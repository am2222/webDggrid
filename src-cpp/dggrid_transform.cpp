// dggrid_transform.cpp
//
// All coordinate transforms and grid utilities implemented against the
// DGGRID v9.41 dglib API (ported from v8.44; see the Z-index notes in
// buildTransformer), verified against the actual header files:
//
//   DgIDGGBase.h   — the Q2DI frame + all RF accessors
//   DgBoundedIDGG.h — SEQNUM linearisation
//   DgIDGGS.h / DgHexIDGGS.h — IDGGS factory
//   DgProjTriRF.h / DgIDGGutil.h — intermediate frame types
//   DgEllipsoidRF.h — DgGeoCoord (latDegs / lonDegs)
//   appex.cpp      — official v8 usage example
//
// ── Reference frame chain ──────────────────────────────────────────────────
//
//   DgGeoSphRF         (GEO, radians — accessed via geoRF)
//       ↕  gnomonic projection
//   DgProjTriRF        (PROJTRI — accessed via dgg.projTriRF())
//       ↕  tri→quad mapping
//   DgQ2DDRF           (Q2DD   — accessed via dgg.q2ddRF())
//       ↕  quantise
//   DgIDGGBase itself  (Q2DI   — DgIDGGBase IS DgDiscRF<DgQ2DICoord,...>)
//       ↕  linearise via DgBoundedIDGG
//   DgBoundedIDGG      (SEQNUM — accessed via dgg.bndRF())
//
//   DgPlaneTriRF       (PLANE  — accessed via dgg.planeRF())
//
// ── Key v8 corrections from v6/dggridR assumptions ────────────────────────
//
//  ❌ assumed                │ ✅ actual v8 API
//  ──────────────────────────┼──────────────────────────────────────────────
//  q2DIRF() accessor         │ DgIDGGBase IS the Q2DI RF (no accessor needed)
//  q2DDRF() (uppercase DD)   │ q2ddRF() (lowercase)
//  dgg.getAddressAsSeqNum()  │ dgg.bndRF().seqNumAddress(q2diCoord)
//  dgg.setAddressFromSeqNum()│ dgg.bndRF().addFromSeqNum(seqnum) → DgQ2DICoord
//  DgGeoCoord(lon, lat)      │ DgGeoCoord(lon, lat, false)  [false = degrees]
//  DgGeoSphDegRF::makeRF(net,│ DgGeoSphDegRF::makeRF(geoRF, name) [no net arg]
//    geoRF, name)            │
//  idggs[res]                │ idggs->idggBase(res) or idggs->idgg(res)
//  geoRF.getPoint(loc, coord)│ geoRF.getAddress(*loc)  → const DgGeoCoord*
//  dynamic_cast<DgIDGG&>(dgg)│ DgIDGGBase already has all accessors needed

#include "dggrid_transform.hpp"

// ── dglib v9 headers ──────────────────────────────────────────────────────
#include <dglib/DgRFNetwork.h>
#include <dglib/DgGeoSphRF.h>       // DgGeoSphRF, DgGeoSphDegRF
#include <dglib/DgEllipsoidRF.h>    // DgGeoCoord (.latDegs / .lonDegs)
#include <dglib/DgIDGGSBase.h>      // DgIDGGSBase
#include <dglib/DgIDGGS.h>          // DgIDGGS::makeRF  (generic factory)
#include <dglib/DgHexIDGGS.h>       // DgHexIDGGS::makeRF
#include <dglib/DgApSeq.h>          // DgApSeq (aperture sequence support)
#include <dglib/DgIDGGBase.h>       // DgIDGGBase (the Q2DI RF + all accessors)
#include <dglib/DgBoundedIDGG.h>    // DgBoundedIDGG (SEQNUM)
#include <dglib/DgProjTriRF.h>      // DgProjTriRF, DgProjTriCoord, DgPlaneTriRF
#include <dglib/DgIDGGutil.h>       // DgQ2DDCoord, DgQ2DDRF, DgPlaneTriRF, DgVertex2DDRF
#include <dglib/DgGridTopo.h>       // Hexagon, Triangle, Diamond, D4, D6
#include <dglib/DgLocation.h>       // DgLocation
#include <dglib/DgPolygon.h>        // DgPolygon
#include <dglib/DgCell.h>           // DgCell
#include <dglib/DgIVec2D.h>         // DgIVec2D (.i(), .j())
#include <dglib/DgDVec2D.h>         // DgDVec2D (.x(), .y())
#include <dglib/DgConstants.h>      // M_PIl, M_ZERO
#include <dglib/DgHierNdxSystemRFSBase.h> // DgHierNdxSystemRFSBase::makeSystem (Z3/Z7/ZORDER)
#include <dglib/DgHierNdxSystemRFBase.h>  // per-resolution system RF (DgHierNdx)
#include <dglib/DgHierNdx.h>              // DgHierNdx, DgHierNdxIntCoord
#include <dglib/DgPolygon.h>              // DgPolygon (cell area boundary)
#include <dglib/DgWGS84RF.h>              // DgWGS84RF (WGS84 datum)
#include <dglib/DgAuthalicConverter.h>    // Dg2WayAuthalicConverter

#include <algorithm>
#include <cmath>
#include <memory>
#include <mutex>
#include <set>
#include <sstream>
#include <stdexcept>
#include <unordered_map>

namespace dggrid {

using namespace dgg::topo;   // Hexagon, Triangle, Diamond, D4, D6, ...

// ===========================================================================
// DgLocation RAII wrapper
// ===========================================================================

// makeLocation() returns a raw DgLocation* that must be deleted.
// Wrap it immediately to avoid leaks.
using LocPtr = std::unique_ptr<DgLocation>;

// bndRF.addFromSeqNum() returns an undefined address for an id that is not in
// the grid, and dglib converts that to a plausible but wrong location, so every
// sequence number has to go through this check.
static DgQ2DICoord q2diFromSeqNum(const DgBoundedIDGG &bndRF, SeqNum sn, int res) {
    // the size is not valid when the cell count overflows 64 bits
    if (sn < 1 || (bndRF.validSize() && sn > bndRF.size()))
        throw std::invalid_argument(
            "sequence number " + std::to_string(sn) + " is out of range 1–" +
            std::to_string(bndRF.size()) + " at resolution " + std::to_string(res));
    return bndRF.addFromSeqNum(static_cast<unsigned long long int>(sn));
}

// ===========================================================================
// Transformer
// ===========================================================================
// Owns one fully constructed DgRFNetwork for a (projection, aperture,
// topology, res) combination.  All RF pointers are non-owning views into
// the network (the network deletes them).

struct Transformer {

    std::unique_ptr<DgRFNetwork> net;

    // Reference frames — raw non-owning pointers into net
    const DgGeoSphRF   *geoRF   = nullptr;  // GEO (radians)
    // Frame of geographic input/output: geoRF itself, or a WGS84 frame
    // connected to it by an authalic latitude converter (datum "WGS84")
    const DgEllipsoidRF *ioRF   = nullptr;
    const DgIDGGSBase  *idggs   = nullptr;  // multi-resolution system
    const DgIDGGBase   *dgg     = nullptr;  // single resolution (IS the Q2DI RF)

    // Intermediate frames — obtained from dgg accessors after build
    const DgProjTriRF  *projTriRF = nullptr; // dgg.projTriRF()
    const DgQ2DDRF     *q2ddRF   = nullptr;  // dgg.q2ddRF()
    const DgPlaneTriRF *planeRF  = nullptr;  // dgg.planeRF()
    const DgBoundedIDGG *bndRF   = nullptr;  // dgg.bndRF()  (SEQNUM)
    
    // Hierarchical address frames (may be null depending on aperture/topology)
    const DgVertex2DDRF *vertexRF  = nullptr;  // dgg.vertexRF() - always available
    // DGGRID v9 moved Z-indexes out of DgIDGGBase into standalone indexing
    // systems built over the whole IDGGS. The *RF members are the system's
    // per-resolution frame (addresses are DgHierNdx carrying both the INT64
    // and digit-string forms). Its intRF() is deliberately not used: in
    // v9.03b DgZ3RF/DgZ7RF/DgZOrderRF::quantify go through the *parent*
    // resolution's string RF (system().pStrRF()) and abort on a digit-count
    // mismatch; DgHierNdxSystemRFBase::quantify uses the correct strRF().
    const DgHierNdxSystemRFSBase *zorderSys = nullptr; // pure aperture 3/4 only
    const DgHierNdxSystemRFSBase *z3Sys     = nullptr; // pure aperture 3 only
    const DgHierNdxSystemRFSBase *z7Sys     = nullptr; // pure aperture 7 only
    const DgHierNdxSystemRFSBase *quadtreeSys = nullptr; // aperture 4 triangles
    const DgHierNdxSystemRFBase *zorderRF = nullptr;
    const DgHierNdxSystemRFBase *z3RF     = nullptr;
    const DgHierNdxSystemRFBase *z7RF     = nullptr;
    const DgHierNdxSystemRFBase *quadtreeRF = nullptr;

    // ── inX: create a DgLocation in the named source frame ──────────────

    LocPtr inGEO(double lon_deg, double lat_deg) const {
        // DgGeoCoord(lon, lat, false) — third arg false = values are in degrees
        DgGeoCoord geo(static_cast<long double>(lon_deg),
                       static_cast<long double>(lat_deg), false);
        return LocPtr(ioRF->makeLocation(geo));
    }

    LocPtr inPROJTRI(uint64_t tnum, double x, double y) const {
        DgProjTriCoord pt(static_cast<int>(tnum),
                          DgDVec2D(static_cast<long double>(x),
                                   static_cast<long double>(y)));
        return LocPtr(projTriRF->makeLocation(pt));
    }

    LocPtr inQ2DD(uint64_t quad, double x, double y) const {
        DgQ2DDCoord pt(static_cast<int>(quad),
                       DgDVec2D(static_cast<long double>(x),
                                static_cast<long double>(y)));
        return LocPtr(q2ddRF->makeLocation(pt));
    }

    LocPtr inQ2DI(uint64_t quad, int64_t i, int64_t j) const {
        // DgIDGGBase IS the Q2DI RF — makeLocation directly on dgg
        DgQ2DICoord pt(static_cast<int>(quad),
                       DgIVec2D(static_cast<long long int>(i),
                                static_cast<long long int>(j)));
        return LocPtr(dgg->makeLocation(pt));
    }

    LocPtr inSEQNUM(uint64_t seqnum) const {
        // bndRF maps seqnum → DgQ2DICoord, then we make a location in dgg
        DgQ2DICoord q2di = q2diFromSeqNum(*bndRF, seqnum, dgg->res());
        return LocPtr(dgg->makeLocation(q2di));
    }

    // ── outX: convert loc to target frame and extract typed address ───────

    void outGEO(LocPtr &loc, double &out_lon, double &out_lat) const {
        ioRF->convert(loc.get());
        const DgGeoCoord *c = ioRF->getAddress(*loc);
        out_lon = static_cast<double>(c->lonDegs());
        out_lat = static_cast<double>(c->latDegs());
    }

    void outPROJTRI(LocPtr &loc,
                    uint64_t &out_tnum, double &out_x, double &out_y) const {
        projTriRF->convert(loc.get());
        const DgProjTriCoord *c = projTriRF->getAddress(*loc);
        out_tnum = static_cast<uint64_t>(c->triNum());
        out_x    = static_cast<double>(c->coord().x());
        out_y    = static_cast<double>(c->coord().y());
    }

    void outQ2DD(LocPtr &loc,
                 uint64_t &out_quad, double &out_x, double &out_y) const {
        q2ddRF->convert(loc.get());
        const DgQ2DDCoord *c = q2ddRF->getAddress(*loc);
        out_quad = static_cast<uint64_t>(c->quadNum());
        out_x    = static_cast<double>(c->coord().x());
        out_y    = static_cast<double>(c->coord().y());
    }

    void outQ2DI(LocPtr &loc,
                 uint64_t &out_quad, int64_t &out_i, int64_t &out_j) const {
        // dgg IS the Q2DI RF — convert into it, then getAddress
        dgg->convert(loc.get());
        const DgQ2DICoord *c = dgg->getAddress(*loc);
        out_quad = static_cast<uint64_t>(c->quadNum());
        out_i    = static_cast<int64_t>(c->coord().i());
        out_j    = static_cast<int64_t>(c->coord().j());
    }

    void outSEQNUM(LocPtr &loc, uint64_t &out_seqnum) const {
        // convert to Q2DI frame (dgg), extract Q2DICoord, then linearise
        dgg->convert(loc.get());
        const DgQ2DICoord *c = dgg->getAddress(*loc);
        out_seqnum = static_cast<uint64_t>(
            bndRF->seqNumAddress(*c));
    }

    void outPLANE(LocPtr &loc, double &out_x, double &out_y) const {
        // DgPlaneTriRF extends DgContCartRF — addresses are DgDVec2D
        planeRF->convert(loc.get());
        const DgDVec2D *c = planeRF->getAddress(*loc);
        out_x = static_cast<double>(c->x());
        out_y = static_cast<double>(c->y());
    }
    
    void outVERTEX2DD(LocPtr &loc, bool &out_keep, int &out_vertNum, 
                      int &out_triNum, double &out_x, double &out_y) const {
        if (!vertexRF) 
            throw std::runtime_error("VERTEX2DD not available");
        vertexRF->convert(loc.get());
        const DgVertex2DDCoord *c = vertexRF->getAddress(*loc);
        out_keep = c->keep();
        out_vertNum = c->vertNum();
        out_triNum = c->triNum();
        out_x = static_cast<double>(c->coord().x());
        out_y = static_cast<double>(c->coord().y());
    }
    
    void outZORDER(LocPtr &loc, uint64_t &out_value) const {
        if (!zorderRF)
            throw std::runtime_error("ZORDER not available (requires a pure aperture 3 or 4 hexagon grid or an aperture 4 diamond grid; not aperture 7, triangles or sequences)");
        zorderRF->convert(loc.get());
        const DgHierNdx *c = zorderRF->getAddress(*loc);
        out_value = c->intNdx().value();
    }
    
    void outZ3(LocPtr &loc, uint64_t &out_value) const {
        if (!z3RF)
            throw std::runtime_error("Z3 not available (requires aperture 3 hexagon grid)");
        z3RF->convert(loc.get());
        const DgHierNdx *c = z3RF->getAddress(*loc);
        out_value = c->intNdx().value();
    }
    
    void outZ7(LocPtr &loc, uint64_t &out_value) const {
        if (!z7RF)
            throw std::runtime_error("Z7 not available (requires aperture 7 hexagon grid)");
        z7RF->convert(loc.get());
        const DgHierNdx *c = z7RF->getAddress(*loc);
        out_value = c->intNdx().value();
    }
    
    void outQUADTREE(LocPtr &loc, uint64_t &out_value) const {
        if (!quadtreeRF)
            throw std::runtime_error("QUADTREE not available (requires a pure aperture 4 triangle grid at resolution 29 or below)");
        quadtreeRF->convert(loc.get());
        const DgHierNdx *c = quadtreeRF->getAddress(*loc);
        out_value = c->intNdx().value();
    }

    // ── inX for hierarchical types ───────────────────────────────────────
    
    LocPtr inVERTEX2DD(bool keep, int vertNum, int triNum, double x, double y) const {
        if (!vertexRF)
            throw std::runtime_error("VERTEX2DD not available");
        DgVertex2DDCoord coord(keep, vertNum, triNum, 
                               DgDVec2D(static_cast<long double>(x), 
                                        static_cast<long double>(y)));
        return LocPtr(vertexRF->makeLocation(coord));
    }
    
    LocPtr inZORDER(uint64_t value) const {
        if (!zorderRF)
            throw std::runtime_error("ZORDER not available (requires a pure aperture 3 or 4 hexagon grid or an aperture 4 diamond grid; not aperture 7, triangles or sequences)");
        DgHierNdx ndx;
        ndx.setIntNdx(DgHierNdxIntCoord(value));
        zorderRF->setStringFromIntCoord(ndx);
        return LocPtr(zorderRF->makeLocation(ndx));
    }
    
    LocPtr inZ3(uint64_t value) const {
        if (!z3RF)
            throw std::runtime_error("Z3 not available (requires aperture 3 hexagon grid)");
        DgHierNdx ndx;
        ndx.setIntNdx(DgHierNdxIntCoord(value));
        z3RF->setStringFromIntCoord(ndx);
        return LocPtr(z3RF->makeLocation(ndx));
    }
    
    LocPtr inZ7(uint64_t value) const {
        if (!z7RF)
            throw std::runtime_error("Z7 not available (requires aperture 7 hexagon grid)");
        DgHierNdx ndx;
        ndx.setIntNdx(DgHierNdxIntCoord(value));
        z7RF->setStringFromIntCoord(ndx);
        return LocPtr(z7RF->makeLocation(ndx));
    }

    LocPtr inQUADTREE(uint64_t value) const {
        if (!quadtreeRF)
            throw std::runtime_error("QUADTREE not available (requires a pure aperture 4 triangle grid at resolution 29 or below)");
        DgHierNdx ndx;
        ndx.setIntNdx(DgHierNdxIntCoord(value));
        quadtreeRF->setStringFromIntCoord(ndx);
        return LocPtr(quadtreeRF->makeLocation(ndx));
    }
};

// ===========================================================================
// Transformer cache
// ===========================================================================

struct CacheKey {
    std::string  projection;
    unsigned int aperture;
    std::string  topology;
    int          res;
    double       azimuth_deg;
    double       pole_lat_deg;
    double       pole_lon_deg;
    bool         is_aperture_sequence;
    std::string  aperture_sequence;
    std::string  datum;
    double       sphere_radius_km;

    bool operator==(const CacheKey &o) const noexcept {
        return projection   == o.projection   &&
               aperture     == o.aperture     &&
               topology     == o.topology     &&
               res          == o.res          &&
               azimuth_deg  == o.azimuth_deg  &&
               pole_lat_deg == o.pole_lat_deg &&
               pole_lon_deg == o.pole_lon_deg &&
               is_aperture_sequence == o.is_aperture_sequence &&
               aperture_sequence    == o.aperture_sequence &&
               datum                == o.datum &&
               sphere_radius_km     == o.sphere_radius_km;
    }
};

struct CacheKeyHash {
    std::size_t operator()(const CacheKey &k) const noexcept {
        return std::hash<std::string>()(k.projection)
             ^ (std::hash<unsigned int>()(k.aperture)  << 4)
             ^ (std::hash<std::string>()(k.topology)   << 8)
             ^ (std::hash<int>()(k.res)                << 16)
             ^ (std::hash<std::string>()(k.aperture_sequence) << 20)
             ^ (std::hash<std::string>()(k.datum)       << 24);
    }
};

static std::mutex                                                    s_mutex;
static std::unordered_map<CacheKey,
                          std::shared_ptr<Transformer>,
                          CacheKeyHash>                               s_cache;

// ---------------------------------------------------------------------------
// buildTransformer — construct a fully wired Transformer from a DggsParams.
// ---------------------------------------------------------------------------
static std::shared_ptr<Transformer> buildTransformer(const DggsParams &p) {

    if (p.res < 0 || p.res > 30)
        throw std::invalid_argument("res must be 0–30, got " +
                                    std::to_string(p.res));
    // Validate aperture sequence constraints
    if (p.is_aperture_sequence) {
        // Aperture sequences only supported for HEXAGON topology
        if (p.topology != "HEXAGON") {
            throw std::invalid_argument(
                "Aperture sequences are only supported for HEXAGON topology, got " + p.topology);
        }
        
        // Validate aperture sequence string contains only valid apertures
        if (p.aperture_sequence.empty()) {
            throw std::invalid_argument(
                "aperture_sequence cannot be empty when is_aperture_sequence is true");
        }
        
        for (char c : p.aperture_sequence) {
            if (c != '3' && c != '4' && c != '7') {
                throw std::invalid_argument(
                    "aperture_sequence contains invalid character '" + 
                    std::string(1, c) + "'. Only '3', '4', and '7' are allowed.");
            }
        }
        
        // Resolution must not exceed sequence length
        if (p.res > static_cast<int>(p.aperture_sequence.length())) {
            throw std::invalid_argument(
                "Resolution " + std::to_string(p.res) + 
                " exceeds aperture sequence length " + 
                std::to_string(p.aperture_sequence.length()));
        }
    }
    // dglib's own message for an unknown projection is less helpful
    if (p.projection != "ISEA" && p.projection != "IVEA" &&
        p.projection != "FULLER" && p.projection != "GNOMONIC")
        throw std::invalid_argument(
            "Unknown projection '" + p.projection +
            "'. Use ISEA, IVEA, FULLER, or GNOMONIC.");

    const bool wgs84 = p.datum == "WGS84";
    if (!wgs84 && p.datum != "AUTHALIC_SPHERE")
        throw std::invalid_argument(
            "Unknown datum '" + p.datum + "'. Use AUTHALIC_SPHERE or WGS84.");

    // same range as DGGRID's custom_sphere_radius; 0 = authalic radius
    const bool customSphere = p.sphere_radius_km != 0.0;
    if (customSphere && !(p.sphere_radius_km >= 1.0 && p.sphere_radius_km <= 10000.0))
        throw std::invalid_argument(
            "sphere_radius_km must be 0 (WGS84 authalic sphere) or 1–10000, got " +
            std::to_string(p.sphere_radius_km));
    // WGS84 maps equal-area onto its authalic sphere only
    if (wgs84 && customSphere)
        throw std::invalid_argument(
            "datum WGS84 requires the authalic sphere (sphere_radius_km 0)");

    auto t   = std::make_shared<Transformer>();
    // Frames register with the network before their constructors finish. If one
    // throws, the network is left holding a pointer to a destroyed frame that
    // its destructor would delete again, so on an error leak the network.
    auto netGuard = std::make_unique<DgRFNetwork>();
    DgRFNetwork &net = *netGuard;
    struct LeakOnThrow {
        std::unique_ptr<DgRFNetwork> &p;
        ~LeakOnThrow() { (void)p.release(); }   // no-op once moved into t
    } leakOnThrow{netGuard};

    // ── Geographic RF (radians) ────────────────────────────────────────────
    // DgGeoSphRF::makeRF returns raw ptr; net owns it.
    t->geoRF = DgGeoSphRF::makeRF(net, "GEO",
        customSphere ? static_cast<long double>(p.sphere_radius_km)
                     : DgWGS84RF::canonicalAuthalicRadiusKM());
    t->ioRF  = t->geoRF;
    if (wgs84) {
        // as in DGGRID's SubOpDGG: the converter registers itself with net
        const DgWGS84RF *wgs84RF = DgWGS84RF::makeRF(net, "WGS84");
        Dg2WayAuthalicConverter(*wgs84RF, *t->geoRF);
        t->ioRF = wgs84RF;
    }

    // ── Icosahedron orientation ────────────────────────────────────────────
    // DgGeoCoord(lon, lat, false) — false = values already in degrees
    const DgGeoCoord vert0(
        static_cast<long double>(p.pole_lon_deg),
        static_cast<long double>(p.pole_lat_deg),
        false);     // isRadians = false

    const long double azDegs = static_cast<long double>(p.azimuth_deg);

    // nRes: build one level above the requested resolution so every
    // resolution from 0 to p.res is valid.
    const int nRes = p.res + 1;

    // ── Build IDGGS ────────────────────────────────────────────────────────
    // Topology enum from DgGridTopo.h (namespace dgg::topo, pulled in above)
    DgGridTopology topo;
    DgGridMetric   metric;
    if      (p.topology == "HEXAGON")  { topo = Hexagon;  metric = D6; }
    else if (p.topology == "TRIANGLE") { topo = Triangle; metric = D4; }
    else if (p.topology == "DIAMOND")  { topo = Diamond;  metric = D4; }
    else throw std::invalid_argument(
        "Unknown topology '" + p.topology + "'. Use HEXAGON, TRIANGLE, or DIAMOND.");

    const DgIDGGSBase *idggs = nullptr;

    // Handle aperture sequences (only for HEXAGON topology)
    if (p.is_aperture_sequence) {
        // Create DgApSeq from string
        DgApSeq apSeq(p.aperture_sequence, "CustomApSeq");
        
        // Use DgHexIDGGS::makeRF for aperture sequences
        idggs = DgHexIDGGS::makeRF(
            net,
            *t->geoRF,
            vert0,
            azDegs,
            p.aperture,      // ignored when isApSeq=true
            nRes,
            "HexIDGGS",
            p.projection,
            true,            // isApSeq = true
            apSeq,           // the aperture sequence
            false,           // isMixed43
            0,               // numAp4
            false            // isSuperfund
        );
    } else {
        // Standard single-aperture grid
        // DgIDGGS::makeRF is the single generic factory that handles all
        // topology/aperture/projection combinations.
        // Signature (from DgIDGGS.h):
        //   makeRF(network, backFrame, vert0, azDegs, aperture, nRes,
        //          gridTopo, gridMetric, name, projType, ...)
        idggs = DgIDGGS::makeRF(
            net,
            *t->geoRF,
            vert0,
            azDegs,
            p.aperture,
            nRes,
            topo,
            metric,
            "IDGGS",
            p.projection
        );
    }

    if (!idggs)
        throw std::runtime_error(
            "makeRF returned null for " +
            p.projection + "/" + p.topology +
            " aperture=" + std::to_string(p.aperture) +
            (p.is_aperture_sequence ? " sequence=" + p.aperture_sequence : ""));

    t->idggs = idggs;

    // ── Get the DgIDGGBase for the specific resolution ─────────────────────
    // DgIDGGSBase::idggBase(res) returns const DgIDGGBase&
    const DgIDGGBase &dgg = idggs->idggBase(p.res);
    t->dgg = &dgg;

    // ── Resolve intermediate frames from DgIDGGBase accessors ─────────────
    // All confirmed from DgIDGGBase.h:
    //   const DgProjTriRF&   projTriRF (void) const { return *projTriRF_; }
    //   const DgQ2DDRF&      q2ddRF    (void) const { return *q2ddRF_; }
    //   const DgPlaneTriRF&  planeRF   (void) const { return *planeRF_; }
    //   const DgBoundedIDGG& bndRF     (void) const { return *bndRF_; }
    t->projTriRF = &dgg.projTriRF();
    t->q2ddRF   = &dgg.q2ddRF();
    t->planeRF  = &dgg.planeRF();
    t->bndRF    = &dgg.bndRF();
    
    // ── Resolve hierarchical address frames (may be null) ─────────────────
    //   const DgVertex2DDRF& vertexRF (void) const { return *vertexRF_; }
    t->vertexRF = &dgg.vertexRF();  // Always available

    // Z-index systems (v9: DgHierNdxSystemRFSBase::makeSystem). makeSystem
    // reports a fatal error on an unsupported grid, so only build the systems
    // DGGRID accepts: pure hexagon apertures,
    // ZORDER on aperture 4 diamonds (fixed in 9.3) and QUADTREE on aperture 4
    // triangles (new in 9.3, resolutions 0–29).
    // The systems are RFs registered with net, which deletes them.
    if (topo == Diamond && p.aperture == 4) {
        t->zorderSys = DgHierNdxSystemRFSBase::makeSystem(
            *idggs, dgg::addtype::ZOrder, dgg::addtype::Int64, "ZOrder");
    } else if (topo == Triangle && p.aperture == 4 && nRes <= 30) {
        t->quadtreeSys = DgHierNdxSystemRFSBase::makeSystem(
            *idggs, dgg::addtype::Quadtree, dgg::addtype::Int64, "Quadtree");
    } else if (topo == Hexagon && !p.is_aperture_sequence) {
        if (p.aperture == 7) {
            t->z7Sys = DgHierNdxSystemRFSBase::makeSystem(
                *idggs, dgg::addtype::Z7, dgg::addtype::Int64, "Z7");
        } else if (p.aperture == 3 || p.aperture == 4) {
            t->zorderSys = DgHierNdxSystemRFSBase::makeSystem(
                *idggs, dgg::addtype::ZOrder, dgg::addtype::Int64, "ZOrder");
            if (p.aperture == 3)
                t->z3Sys = DgHierNdxSystemRFSBase::makeSystem(
                    *idggs, dgg::addtype::Z3, dgg::addtype::Int64, "Z3");
        }
    }
    if (t->zorderSys) t->zorderRF = &t->zorderSys->sysRF(p.res);
    if (t->z3Sys)     t->z3RF     = &t->z3Sys->sysRF(p.res);
    if (t->z7Sys)     t->z7RF     = &t->z7Sys->sysRF(p.res);
    if (t->quadtreeSys) t->quadtreeRF = &t->quadtreeSys->sysRF(p.res);

    t->net = std::move(netGuard);
    return t;
}

// ---------------------------------------------------------------------------
// getTransformer — returns a cached Transformer; builds on first call.
// ---------------------------------------------------------------------------
static std::shared_ptr<Transformer> getTransformer(const DggsParams &p) {
    CacheKey key{p.projection, p.aperture, p.topology, p.res,
                 p.azimuth_deg, p.pole_lat_deg, p.pole_lon_deg,
                 p.is_aperture_sequence, p.aperture_sequence,
                 p.datum, p.sphere_radius_km};
    {
        std::lock_guard<std::mutex> lk(s_mutex);
        auto it = s_cache.find(key);
        if (it != s_cache.end()) return it->second;
    }
    auto t = buildTransformer(p);   // expensive — outside the lock
    std::lock_guard<std::mutex> lk(s_mutex);
    auto [it, _] = s_cache.emplace(key, std::move(t));
    return it->second;
}

// ===========================================================================
// Cell polygon vertices — uses the transformer cache
// ===========================================================================

// Writes the closed polygon ring for `sn` directly into `out_x`/`out_y`,
// reusing `scratch` to avoid a heap allocation per cell.
// Returns the number of vertices appended (including the closing point).
static unsigned int computeCellVertices(
    const DgIDGGBase    &dgg,
    const DgBoundedIDGG &bndRF,
    const DgEllipsoidRF &ioRF,
    uint64_t sn,
    int densify,
    bool edgeCrossings,
    std::vector<std::pair<double,double>> &scratch,
    std::vector<double> &out_x,
    std::vector<double> &out_y)
{
    DgQ2DICoord q2di = q2diFromSeqNum(bndRF, sn, dgg.res());
    std::unique_ptr<DgLocation> loc(dgg.makeLocation(q2di));

    DgPolygon verts(dgg);
    dgg.setVertices(*loc, verts, densify, edgeCrossings);

    // the vertices are in dgg.geoRF(); convert them to the output datum
    if (&ioRF != &dgg.geoRF())
        ioRF.convert(verts);

    const DgPolygon  &reg   = verts;
    const int n = reg.size();

    scratch.clear();
    scratch.reserve(static_cast<std::size_t>(n));
    for (int i = 0; i < n; i++) {
        const DgGeoCoord *c = ioRF.getAddress(reg[i]);
        scratch.push_back({ static_cast<double>(c->lonDegs()),
                            static_cast<double>(c->latDegs()) });
    }

    // DGGRID emits boundary vertices in correct traversal order around the
    // spherical polygon. We previously re-sorted by atan2 around the
    // arithmetic (lon, lat) centroid as a "safety net," but that centroid is
    // meaningless for any cell whose vertices straddle a pole — it produced
    // the wrong order for polar caps (e.g. cell 47 @ res 2). Trust DGGRID's
    // ordering as-is.

    for (int i = 0; i < n; i++) { out_x.push_back(scratch[i].first); out_y.push_back(scratch[i].second); }
    out_x.push_back(scratch[0].first); out_y.push_back(scratch[0].second);
    return static_cast<unsigned int>(n + 1);
}

CellVerticesResult seqNumsToVertices(const DggsParams &p,
                                      const std::vector<SeqNum> &seqnums,
                                      int densify, bool edgeCrossings)
{
    // DGGRID's densification parameter has the same range
    if (densify < 0 || densify > 500)
        throw std::invalid_argument("densification must be 0–500, got " +
                                    std::to_string(densify));

    auto t = getTransformer(p);   // reuses cached DgRFNetwork
    CellVerticesResult out;

    // Estimate vertices per cell from topology to avoid repeated reallocations.
    // Hexagons produce 7 (6 + closing), triangles 4, diamonds 5.
    std::size_t vertsPerCell = 7;
    if      (p.topology == "TRIANGLE") vertsPerCell = 4;
    else if (p.topology == "DIAMOND")  vertsPerCell = 5;
    vertsPerCell = (vertsPerCell - 1) * (static_cast<std::size_t>(densify) + 1) + 1;

    out.counts.reserve(seqnums.size());
    out.x.reserve(seqnums.size() * vertsPerCell);
    out.y.reserve(seqnums.size() * vertsPerCell);

    std::vector<std::pair<double,double>> scratch;
    scratch.reserve(vertsPerCell);

    for (auto sn : seqnums) {
        const unsigned int nv =
            computeCellVertices(*t->dgg, *t->bndRF, *t->ioRF, sn, densify,
                                edgeCrossings, scratch, out.x, out.y);
        out.counts.push_back(static_cast<double>(nv));
    }
    return out;
}

// ===========================================================================
// Distance
// ===========================================================================

double geoDistanceKM(const DggsParams &p,
                     double lon1_deg, double lat1_deg,
                     double lon2_deg, double lat2_deg)
{
    // dglib reports bad coordinates with a fatal error, so check here
    for (double v : { lon1_deg, lat1_deg, lon2_deg, lat2_deg })
        if (!std::isfinite(v))
            throw std::invalid_argument("coordinates must be finite numbers");
    if (std::fabs(lat1_deg) > 90.0 || std::fabs(lat2_deg) > 90.0)
        throw std::invalid_argument("latitude must be within [-90, 90]");

    auto t = getTransformer(p);
    const DgGeoCoord a(lon1_deg, lat1_deg, false);   // degrees
    const DgGeoCoord b(lon2_deg, lat2_deg, false);

    // DGGRID 9.31's DgGeodesic converges for every pair (antipodal included),
    // so the old Vincenty "nearly antipodal" guard is gone.
    return static_cast<double>(t->ioRF->dist(a, b));
}

GeodesicInverseResult geodesicInverse(const DggsParams &p,
                                      double lon1_deg, double lat1_deg,
                                      double lon2_deg, double lat2_deg)
{
    for (double v : { lon1_deg, lat1_deg, lon2_deg, lat2_deg })
        if (!std::isfinite(v))
            throw std::invalid_argument("coordinates must be finite numbers");
    if (std::fabs(lat1_deg) > 90.0 || std::fabs(lat2_deg) > 90.0)
        throw std::invalid_argument("latitude must be within [-90, 90]");

    auto t = getTransformer(p);
    const DgGeoCoord a(lon1_deg, lat1_deg, false);
    const DgGeoCoord b(lon2_deg, lat2_deg, false);
    // dglib's long double, which DGGRID_DOUBLE_PRECISION rewrites to double
    decltype(a.lat()) distM = 0, az = 0;
    if (!t->ioRF->geodesicInverse(a, b, distM, az))
        throw std::runtime_error("geodesic inverse failed for these coordinates");
    return { static_cast<double>(distM / 1000),
             static_cast<double>(az * M_180_PI) };
}

GeoCoord geodesicDirect(const DggsParams &p,
                        double lon_deg, double lat_deg,
                        double azimuth_deg, double distance_km)
{
    // geodesicDirect reports bad input with a fatal error
    for (double v : { lon_deg, lat_deg, azimuth_deg, distance_km })
        if (!std::isfinite(v))
            throw std::invalid_argument(
                "coordinates, azimuth and distance must be finite numbers");
    if (std::fabs(lat_deg) > 90.0)
        throw std::invalid_argument("latitude must be within [-90, 90]");

    auto t = getTransformer(p);
    const DgGeoCoord from(lon_deg, lat_deg, false);
    const DgGeoCoord to = t->ioRF->geodesicDirect(
        from, static_cast<long double>(azimuth_deg) * M_PI_180,
        static_cast<long double>(distance_km) * 1000.0L);
    return { static_cast<double>(to.lonDegs()),
             static_cast<double>(to.latDegs()) };
}

std::vector<double> seqNumsToAreaKM2(const DggsParams &p,
                                     const std::vector<SeqNum> &seqnums,
                                     int densify)
{
    if (densify < 0 || densify > 500)
        throw std::invalid_argument("densification must be 0–500, got " +
                                    std::to_string(densify));

    auto t = getTransformer(p);
    std::vector<double> out;
    out.reserve(seqnums.size());
    for (auto sn : seqnums) {
        const DgQ2DICoord q2di = q2diFromSeqNum(*t->bndRF, sn, p.res);
        out.push_back(static_cast<double>(t->idggs->cellAreaKM(
            DgResAdd<DgQ2DICoord>(q2di, p.res), densify, *t->ioRF)));
    }
    return out;
}

// ===========================================================================
// Utility functions
// ===========================================================================

DggsParams construct(
        const std::string& projection,
        unsigned int       aperture,
        const std::string& topology,
        int                res,
        double             azimuth_deg,
        double             pole_lat_deg,
        double             pole_lon_deg,
        bool               is_aperture_sequence,
        const std::string& aperture_sequence,
        const std::string& datum,
        double             sphere_radius_km)
{
    if (res < 0 || res > 30)
        throw std::invalid_argument("res must be 0–30");
    
    DggsParams p;
    p.projection = projection;
    p.aperture = aperture;
    p.topology = topology;
    p.res = res;
    p.azimuth_deg = azimuth_deg;
    p.pole_lat_deg = pole_lat_deg;
    p.pole_lon_deg = pole_lon_deg;
    p.is_aperture_sequence = is_aperture_sequence;
    p.aperture_sequence = aperture_sequence;
    p.datum = datum;
    p.sphere_radius_km = sphere_radius_km;

    return p;
}

DggsParams setRes(const DggsParams &p, int res) { return p.withRes(res); }

std::vector<ResInfo> getRes(const DggsParams &p) {
    // Build an IDGGS that covers all resolutions 0–30, then read gridStats()
    // off each individual DgIDGGBase.
    DggsParams full = p;
    
    // For aperture sequences, max resolution is sequence length
    int maxRes = 30;
    if (p.is_aperture_sequence && !p.aperture_sequence.empty()) {
        maxRes = std::min(30, static_cast<int>(p.aperture_sequence.length()));
    }
    
    full.res = maxRes;
    auto t   = getTransformer(full);

    std::vector<ResInfo> rows;
    rows.reserve(maxRes + 1);
    for (int r = 0; r <= maxRes; ++r) {
        const DgIDGGBase &dgg_r = t->idggs->idggBase(r);
        // DgGridStats (from DgIDGGutil.h):
        //   nCells()      → unsigned long long int
        //   cellAreaKM()  → long double
        //   cellDistKM()  → long double
        //   cls()         → long double
        const DgGridStats &gs = dgg_r.gridStats();
        rows.push_back(ResInfo{
            r,
            static_cast<uint64_t>(gs.nCells()),
            static_cast<double>(gs.cellAreaKM()),
            static_cast<double>(gs.cellDistKM()),
            static_cast<double>(gs.cls())
        });
    }
    return rows;
}

// Returns stats for a single resolution without allocating the full 31-element
// vector that getRes() produces. Uses the same cached transformer.
ResInfo getResAt(const DggsParams &p, int res) {
    if (res < 0 || res > 30)
        throw std::invalid_argument("res out of range 0–30");
    
    // For aperture sequences, determine max valid resolution
    int maxRes = 30;
    if (p.is_aperture_sequence && !p.aperture_sequence.empty()) {
        maxRes = static_cast<int>(p.aperture_sequence.length());
        if (res > maxRes) {
            throw std::invalid_argument(
                "Resolution " + std::to_string(res) + 
                " exceeds aperture sequence length " + std::to_string(maxRes));
        }
    }
    
    DggsParams full = p;
    full.res = maxRes;
    auto t = getTransformer(full);
    const DgIDGGBase  &dgg_r = t->idggs->idggBase(res);
    const DgGridStats &gs    = dgg_r.gridStats();
    return ResInfo{
        res,
        static_cast<uint64_t>(gs.nCells()),
        static_cast<double>(gs.cellAreaKM()),
        static_cast<double>(gs.cellDistKM()),
        static_cast<double>(gs.cls())
    };
}

uint64_t maxCell(const DggsParams &p, int res) {
    int target = (res == -1) ? p.res : res;
    if (target < 0 || target > 30)
        throw std::invalid_argument("res out of range 0–30");
    return getResAt(p, target).cells;
}

std::string info(const DggsParams &p) {
    auto rows = getRes(p);
    auto &row = rows[static_cast<std::size_t>(p.res)];
    std::ostringstream os;
    os << "DGGS: " << p.projection
       << "  aperture=" << p.aperture
       << "  topology=" << p.topology
       << "  res=" << p.res << "\n"
       << "  cells:      " << row.cells      << "\n"
       << "  area_km²:   " << row.area_km    << "\n"
       << "  spacing_km: " << row.spacing_km << "\n"
       << "  cls_km:     " << row.cls_km     << "\n";
    return os.str();
}

// ===========================================================================
// FROM GEO
// ===========================================================================

GeoCoord geoToGeo(const DggsParams &p, double lon_deg, double lat_deg) {
    auto t = getTransformer(p);
    auto loc = t->inGEO(lon_deg, lat_deg);
    GeoCoord r{};
    t->outGEO(loc, r.lon_deg, r.lat_deg);
    return r;
}

PlaneCoord geoToPlane(const DggsParams &p, double lon_deg, double lat_deg) {
    auto t = getTransformer(p);
    auto loc = t->inGEO(lon_deg, lat_deg);
    PlaneCoord r{};
    t->outPLANE(loc, r.x, r.y);
    return r;
}

ProjTriCoord geoToProjTri(const DggsParams &p, double lon_deg, double lat_deg) {
    auto t = getTransformer(p);
    auto loc = t->inGEO(lon_deg, lat_deg);
    ProjTriCoord r{};
    t->outPROJTRI(loc, r.tnum, r.x, r.y);
    return r;
}

Q2DDCoord geoToQ2DD(const DggsParams &p, double lon_deg, double lat_deg) {
    auto t = getTransformer(p);
    auto loc = t->inGEO(lon_deg, lat_deg);
    Q2DDCoord r{};
    t->outQ2DD(loc, r.quad, r.x, r.y);
    return r;
}

Q2DICoord geoToQ2DI(const DggsParams &p, double lon_deg, double lat_deg) {
    auto t = getTransformer(p);
    auto loc = t->inGEO(lon_deg, lat_deg);
    Q2DICoord r{};
    t->outQ2DI(loc, r.quad, r.i, r.j);
    return r;
}

SeqNum geoToSeqNum(const DggsParams &p, double lon_deg, double lat_deg) {
    auto t = getTransformer(p);
    auto loc = t->inGEO(lon_deg, lat_deg);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ===========================================================================
// FROM PROJTRI
// ===========================================================================

GeoCoord projTriToGeo(const DggsParams &p, uint64_t tnum, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inPROJTRI(tnum, x, y);
    GeoCoord r{};
    t->outGEO(loc, r.lon_deg, r.lat_deg);
    return r;
}

PlaneCoord projTriToPlane(const DggsParams &p, uint64_t tnum, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inPROJTRI(tnum, x, y);
    PlaneCoord r{};
    t->outPLANE(loc, r.x, r.y);
    return r;
}

ProjTriCoord projTriToProjTri(const DggsParams &p, uint64_t tnum, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inPROJTRI(tnum, x, y);
    ProjTriCoord r{};
    t->outPROJTRI(loc, r.tnum, r.x, r.y);
    return r;
}

Q2DDCoord projTriToQ2DD(const DggsParams &p, uint64_t tnum, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inPROJTRI(tnum, x, y);
    Q2DDCoord r{};
    t->outQ2DD(loc, r.quad, r.x, r.y);
    return r;
}

Q2DICoord projTriToQ2DI(const DggsParams &p, uint64_t tnum, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inPROJTRI(tnum, x, y);
    Q2DICoord r{};
    t->outQ2DI(loc, r.quad, r.i, r.j);
    return r;
}

SeqNum projTriToSeqNum(const DggsParams &p, uint64_t tnum, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inPROJTRI(tnum, x, y);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ===========================================================================
// FROM Q2DD
// ===========================================================================

GeoCoord q2DDToGeo(const DggsParams &p, uint64_t quad, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DD(quad, x, y);
    GeoCoord r{};
    t->outGEO(loc, r.lon_deg, r.lat_deg);
    return r;
}

PlaneCoord q2DDToPlane(const DggsParams &p, uint64_t quad, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DD(quad, x, y);
    PlaneCoord r{};
    t->outPLANE(loc, r.x, r.y);
    return r;
}

ProjTriCoord q2DDToProjTri(const DggsParams &p, uint64_t quad, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DD(quad, x, y);
    ProjTriCoord r{};
    t->outPROJTRI(loc, r.tnum, r.x, r.y);
    return r;
}

Q2DDCoord q2DDToQ2DD(const DggsParams &p, uint64_t quad, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DD(quad, x, y);
    Q2DDCoord r{};
    t->outQ2DD(loc, r.quad, r.x, r.y);
    return r;
}

Q2DICoord q2DDToQ2DI(const DggsParams &p, uint64_t quad, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DD(quad, x, y);
    Q2DICoord r{};
    t->outQ2DI(loc, r.quad, r.i, r.j);
    return r;
}

SeqNum q2DDToSeqNum(const DggsParams &p, uint64_t quad, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DD(quad, x, y);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ===========================================================================
// FROM Q2DI
// ===========================================================================

GeoCoord q2DIToGeo(const DggsParams &p, uint64_t quad, int64_t i, int64_t j) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DI(quad, i, j);
    GeoCoord r{};
    t->outGEO(loc, r.lon_deg, r.lat_deg);
    return r;
}

PlaneCoord q2DIToPlane(const DggsParams &p, uint64_t quad, int64_t i, int64_t j) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DI(quad, i, j);
    PlaneCoord r{};
    t->outPLANE(loc, r.x, r.y);
    return r;
}

ProjTriCoord q2DIToProjTri(const DggsParams &p, uint64_t quad, int64_t i, int64_t j) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DI(quad, i, j);
    ProjTriCoord r{};
    t->outPROJTRI(loc, r.tnum, r.x, r.y);
    return r;
}

Q2DDCoord q2DIToQ2DD(const DggsParams &p, uint64_t quad, int64_t i, int64_t j) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DI(quad, i, j);
    Q2DDCoord r{};
    t->outQ2DD(loc, r.quad, r.x, r.y);
    return r;
}

Q2DICoord q2DIToQ2DI(const DggsParams &p, uint64_t quad, int64_t i, int64_t j) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DI(quad, i, j);
    Q2DICoord r{};
    t->outQ2DI(loc, r.quad, r.i, r.j);
    return r;
}

SeqNum q2DIToSeqNum(const DggsParams &p, uint64_t quad, int64_t i, int64_t j) {
    auto t = getTransformer(p);
    auto loc = t->inQ2DI(quad, i, j);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ===========================================================================
// FROM SEQNUM
// ===========================================================================

GeoCoord seqNumToGeo(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    GeoCoord r{};
    t->outGEO(loc, r.lon_deg, r.lat_deg);
    return r;
}

PlaneCoord seqNumToPlane(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    PlaneCoord r{};
    t->outPLANE(loc, r.x, r.y);
    return r;
}

ProjTriCoord seqNumToProjTri(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    ProjTriCoord r{};
    t->outPROJTRI(loc, r.tnum, r.x, r.y);
    return r;
}

Q2DDCoord seqNumToQ2DD(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    Q2DDCoord r{};
    t->outQ2DD(loc, r.quad, r.x, r.y);
    return r;
}

Q2DICoord seqNumToQ2DI(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    Q2DICoord r{};
    t->outQ2DI(loc, r.quad, r.i, r.j);
    return r;
}

SeqNum seqNumToSeqNum(const DggsParams &p, SeqNum seqnum) {
    // Round-trip: validates and normalises the seqnum.
    // For valid inputs the output equals the input.
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ===========================================================================
// NEIGHBORS
// ===========================================================================

std::vector<SeqNum> seqNumNeighbors(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    
    // Convert seqnum to Q2DI location
    auto loc = t->inSEQNUM(seqnum);
    
    // Create a vector for neighbors
    DgLocVector neighbors(*(t->dgg));
    
    // Get neighbors (triangle topology not supported by DGGRID)
    if (t->dgg->gridTopo() == Triangle) {
        throw std::runtime_error("Neighbors not implemented for Triangle grids");
    }
    
    t->dgg->setNeighbors(*loc, neighbors);
    
    // Convert neighbor locations to seqnums
    std::vector<SeqNum> result;
    result.reserve(neighbors.size());
    
    for (int i = 0; i < neighbors.size(); i++) {
        const DgQ2DICoord *q2di = t->dgg->getAddress(neighbors[i]);
        uint64_t nbr_seqnum = t->bndRF->seqNumAddress(*q2di);
        result.push_back(static_cast<SeqNum>(nbr_seqnum));
    }
    
    return result;
}

std::vector<SeqNum> seqNumsNeighbors(const DggsParams &p, 
                                      const std::vector<SeqNum>& seqnums) {
    // Batch version: returns concatenated neighbors for all input seqnums
    std::vector<SeqNum> result;
    result.reserve(seqnums.size() * 6); // Estimate 6 neighbors per hex cell
    
    for (const auto& seqnum : seqnums) {
        auto neighbors = seqNumNeighbors(p, seqnum);
        result.insert(result.end(), neighbors.begin(), neighbors.end());
    }
    
    return result;
}

// ===========================================================================
// PARENT/CHILD
// ===========================================================================

SeqNum seqNumParent(const DggsParams &p, SeqNum seqnum) {
    if (p.res <= 0) {
        throw std::runtime_error("Cannot get parent: already at resolution 0");
    }

    // Strategy: convert the child cell's center point to the parent resolution.
    // This correctly identifies the containing parent cell, unlike setParents()
    // which returns all touching parents and may pick the wrong one for
    // cells near parent boundaries.
    auto t = getTransformer(p);

    // Convert seqnum → GEO (cell center)
    auto loc = t->inSEQNUM(seqnum);
    double lon_deg = 0, lat_deg = 0;
    t->outGEO(loc, lon_deg, lat_deg);

    // Convert GEO → SEQNUM at parent resolution (res - 1)
    DggsParams parentParams = p;
    parentParams.res = p.res - 1;
    return geoToSeqNum(parentParams, lon_deg, lat_deg);
}

std::vector<SeqNum> seqNumsParents(const DggsParams &p,
                                    const std::vector<SeqNum>& seqnums) {
    std::vector<SeqNum> result;
    result.reserve(seqnums.size());

    for (const auto& seqnum : seqnums) {
        result.push_back(seqNumParent(p, seqnum));
    }

    return result;
}

std::vector<SeqNum> seqNumAllParents(const DggsParams &p, SeqNum seqnum) {
    if (p.res <= 0) {
        throw std::runtime_error("Cannot get parents: already at resolution 0");
    }

    // Use DGGRID's setParents which finds all parent cells that touch the
    // child cell (via edge midpoint sampling). For interior cells this
    // typically returns 1 parent; for cells on a parent boundary it may
    // return 2 or more.
    auto t = getTransformer(p);

    auto loc = t->inSEQNUM(seqnum);
    const DgQ2DICoord *q2di = t->dgg->getAddress(*loc);

    DgLocVector parents(*(t->idggs));
    t->idggs->setParents(p.res, *loc, parents);

    const DgIDGGBase &parent_dgg = t->idggs->idggBase(p.res - 1);

    std::vector<SeqNum> result;
    // Deduplicate: setParents may return the same cell more than once
    std::set<uint64_t> seen;
    for (int i = 0; i < parents.size(); i++) {
        DgLocation parent_loc(parents[i]);
        parent_dgg.convert(&parent_loc);
        const DgQ2DICoord *parent_q2di = parent_dgg.getAddress(parent_loc);
        uint64_t parent_seqnum = parent_dgg.bndRF().seqNumAddress(*parent_q2di);
        if (seen.insert(parent_seqnum).second) {
            result.push_back(static_cast<SeqNum>(parent_seqnum));
        }
    }

    // Ensure the primary (containing) parent is first
    SeqNum primary = seqNumParent(p, seqnum);
    auto it = std::find(result.begin(), result.end(), primary);
    if (it != result.end() && it != result.begin()) {
        std::iter_swap(result.begin(), it);
    } else if (it == result.end()) {
        result.insert(result.begin(), primary);
    }

    return result;
}

std::vector<std::vector<SeqNum>> seqNumsAllParents(const DggsParams &p,
                                                     const std::vector<SeqNum>& seqnums) {
    std::vector<std::vector<SeqNum>> result;
    result.reserve(seqnums.size());
    for (const auto& seqnum : seqnums) {
        result.push_back(seqNumAllParents(p, seqnum));
    }
    return result;
}

std::vector<SeqNum> seqNumChildren(const DggsParams &p, SeqNum seqnum) {
    // For children, we need res+1 to exist
    // Temporarily bump res to ensure IDGGS has the child resolution
    DggsParams p_with_children = p;
    if (p.res < 10) {
        p_with_children.res = p.res + 1;
    }
    auto t = getTransformer(p_with_children);
    
    // Get the DGG at the parent resolution
    const DgIDGGBase &parent_dgg = t->idggs->idggBase(p.res);
    
    // Convert seqnum to Q2DI coordinate
    DgQ2DICoord q2di = q2diFromSeqNum(parent_dgg.bndRF(), seqnum, p.res);
    
    // Create a ResAdd for the parent resolution
    DgResAdd<DgQ2DICoord> q2diR(q2di, p.res);
    
    // Get all children (interior + boundary cells)
    // For hexagons, this returns 7 cells (1 interior + 6 boundary)
    DgLocVector children;
    t->idggs->setAllChildren(q2diR, children);
    
    // Convert to seqnums at child resolution
    const DgIDGGBase &child_dgg = t->idggs->idggBase(p.res + 1);
    std::vector<SeqNum> result;
    result.reserve(children.size());
    
    for (int i = 0; i < children.size(); i++) {
        // Create a non-const copy to convert
        DgLocation child_loc(children[i]);
        child_dgg.convert(&child_loc);
        const DgQ2DICoord *child_q2di = child_dgg.getAddress(child_loc);
        uint64_t child_seqnum = child_dgg.bndRF().seqNumAddress(*child_q2di);
        result.push_back(static_cast<SeqNum>(child_seqnum));
    }
    
    return result;
}

std::vector<std::vector<SeqNum>> seqNumsChildren(const DggsParams &p,
                                                   const std::vector<SeqNum>& seqnums) {
    std::vector<std::vector<SeqNum>> result;
    result.reserve(seqnums.size());
    
    for (const auto& seqnum : seqnums) {
        result.push_back(seqNumChildren(p, seqnum));
    }
    
    return result;
}

// ===========================================================================
// INDEXING PARENT/CHILDREN (DGGRID v9 hierarchical indexing systems)
// ===========================================================================
// Unlike the spatial parent/children above, these follow the digit
// structure of a Z3, Z7 or ZORDER index: the indexing parent drops the last
// digit and the indexing children append one. They need not coincide with
// the containing cell or the cells covering the parent's area.

// Select the indexing system for a transformer. An empty name picks the one
// matching the grid (Z7 for aperture 7, Z3 for aperture 3, ZORDER for 4,
// QUADTREE for aperture 4 triangles).
static const DgHierNdxSystemRFSBase *indexSystem(const Transformer &t,
                                                 const std::string &system) {
    const DgHierNdxSystemRFSBase *sys = nullptr;
    if (system.empty())
        sys = t.z7Sys ? t.z7Sys : (t.z3Sys ? t.z3Sys :
              (t.zorderSys ? t.zorderSys : t.quadtreeSys));
    else if (system == "Z7")       sys = t.z7Sys;
    else if (system == "Z3")       sys = t.z3Sys;
    else if (system == "ZORDER")   sys = t.zorderSys;
    else if (system == "QUADTREE") sys = t.quadtreeSys;
    else throw std::invalid_argument(
        "Unknown indexing system '" + system + "'. Use Z3, Z7, ZORDER or QUADTREE.");

    if (!sys)
        throw std::runtime_error(
            "Indexing system " + (system.empty() ? std::string("") : system + " ") +
            "not available (Z7 requires pure aperture 7, Z3 pure aperture 3, "
            "ZORDER pure aperture 3 or 4 hexagon or aperture 4 diamond grids, "
            "QUADTREE aperture 4 triangle grids; not aperture sequences)");
    return sys;
}

// Map a DgResAdd<DgHierNdx> location produced by an indexing system back to
// a SEQNUM at the resolution it carries.
static SeqNum indexLocToSeqNum(const Transformer &t,
                               const DgHierNdxSystemRFSBase &sys,
                               const DgLocation &loc) {
    const DgResAdd<DgHierNdx> *add = sys.getAddress(loc);
    const int res = add->res();
    DgQ2DICoord q2di = sys.sysRF(res).invQuantify(add->address());
    return static_cast<SeqNum>(
        t.idggs->idggBase(res).bndRF().seqNumAddress(q2di));
}

SeqNum seqNumIndexParent(const DggsParams &p, SeqNum seqnum,
                         const std::string &system) {
    if (p.res <= 0)
        throw std::runtime_error("Cannot get indexing parent: already at resolution 0");

    auto t = getTransformer(p);
    const DgHierNdxSystemRFSBase *sys = indexSystem(*t, system);

    DgQ2DICoord q2di = q2diFromSeqNum(*t->bndRF, seqnum, p.res);
    DgLocation parent(*sys);
    sys->setNdxParent(DgResAdd<DgQ2DICoord>(q2di, p.res), parent);
    return indexLocToSeqNum(*t, *sys, parent);
}

std::vector<SeqNum> seqNumsIndexParents(const DggsParams &p,
                                        const std::vector<SeqNum>& seqnums,
                                        const std::string &system) {
    std::vector<SeqNum> result;
    result.reserve(seqnums.size());
    for (const auto& seqnum : seqnums)
        result.push_back(seqNumIndexParent(p, seqnum, system));
    return result;
}

std::vector<SeqNum> seqNumIndexChildren(const DggsParams &p, SeqNum seqnum,
                                        const std::string &system) {
    // The indexing system needs res+1 to exist, as in seqNumChildren
    DggsParams p_with_children = p;
    p_with_children.res = p.res + 1;
    auto t = getTransformer(p_with_children);
    const DgHierNdxSystemRFSBase *sys = indexSystem(*t, system);

    DgQ2DICoord q2di = q2diFromSeqNum(t->idggs->idggBase(p.res).bndRF(), seqnum, p.res);
    DgLocVector children(*sys);
    sys->setNdxChildren(DgResAdd<DgQ2DICoord>(q2di, p.res), children);

    std::vector<SeqNum> result;
    result.reserve(children.size());
    for (int i = 0; i < children.size(); i++)
        result.push_back(indexLocToSeqNum(*t, *sys, children[i]));
    return result;
}

std::vector<std::vector<SeqNum>> seqNumsIndexChildren(const DggsParams &p,
                                                      const std::vector<SeqNum>& seqnums,
                                                      const std::string &system) {
    std::vector<std::vector<SeqNum>> result;
    result.reserve(seqnums.size());
    for (const auto& seqnum : seqnums)
        result.push_back(seqNumIndexChildren(p, seqnum, system));
    return result;
}

// ===========================================================================
// HIERARCHICAL ADDRESS TYPES - SEQNUM conversions
// ===========================================================================

// ── VERTEX2DD ──────────────────────────────────────────────────────────────

Vertex2DDCoord seqNumToVertex2DD(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    Vertex2DDCoord r{};
    t->outVERTEX2DD(loc, r.keep, r.vertNum, r.triNum, r.x, r.y);
    return r;
}

SeqNum vertex2DDToSeqNum(const DggsParams &p, bool keep, int vertNum, 
                          int triNum, double x, double y) {
    auto t = getTransformer(p);
    auto loc = t->inVERTEX2DD(keep, vertNum, triNum, x, y);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ── ZORDER ─────────────────────────────────────────────────────────────────

ZOrderCoord seqNumToZOrder(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    ZOrderCoord r{};
    t->outZORDER(loc, r.value);
    return r;
}

SeqNum zOrderToSeqNum(const DggsParams &p, uint64_t value) {
    auto t = getTransformer(p);
    auto loc = t->inZORDER(value);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ── Z3 ─────────────────────────────────────────────────────────────────────

Z3Coord seqNumToZ3(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    Z3Coord r{};
    t->outZ3(loc, r.value);
    return r;
}

SeqNum z3ToSeqNum(const DggsParams &p, uint64_t value) {
    auto t = getTransformer(p);
    auto loc = t->inZ3(value);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ── Z7 ─────────────────────────────────────────────────────────────────────

Z7Coord seqNumToZ7(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    Z7Coord r{};
    t->outZ7(loc, r.value);
    return r;
}

SeqNum z7ToSeqNum(const DggsParams &p, uint64_t value) {
    auto t = getTransformer(p);
    auto loc = t->inZ7(value);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

// ── QUADTREE ───────────────────────────────────────────────────────────────

QuadtreeCoord seqNumToQuadtree(const DggsParams &p, SeqNum seqnum) {
    auto t = getTransformer(p);
    auto loc = t->inSEQNUM(seqnum);
    QuadtreeCoord r{};
    t->outQUADTREE(loc, r.value);
    return r;
}

SeqNum quadtreeToSeqNum(const DggsParams &p, uint64_t value) {
    auto t = getTransformer(p);
    auto loc = t->inQUADTREE(value);
    SeqNum r = 0;
    t->outSEQNUM(loc, r);
    return r;
}

} // namespace dggrid
