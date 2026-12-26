// @ts-ignore
import { loadWasm, unloadWasm } from './libdggrid.wasm.js';
import { Feature, FeatureCollection, GeoJSON, GeoJsonProperties, Polygon, Position } from 'geojson';

/**
 * The shape of each cell in the Discrete Global Grid System.
 *
 * DGGRID supports four cell topologies. The most common choice for geospatial
 * analysis is `HEXAGON` because hexagonal cells have equal adjacency (every
 * neighbour shares an edge), uniform area, and minimal boundary-to-area ratio.
 *
 * @export
 * @enum {string}
 *
 * @example
 * ```ts
 * import { Topology } from 'webdggrid';
 *
 * dggs.setDggs({ topology: Topology.HEXAGON, ... }, 4);
 * ```
 */
export enum Topology {
    /** Six-sided cells — the default and most widely used topology. */
    'HEXAGON' = 'HEXAGON',
    /** Three-sided cells. */
    'TRIANGLE' = 'TRIANGLE',
    /** Four-sided diamond cells (squares rotated 45°). */
    'DIAMOND' = 'DIAMOND',
}

/**
 * The map projection used to place the polyhedron faces onto the sphere.
 *
 * - **ISEA** (Icosahedral Snyder Equal Area) — preserves cell area at the cost
 *   of shape distortion. Recommended for most analytical use-cases.
 * - **IVEA** (Icosahedral Vertex-oriented Equal Area) — equal-area, with
 *   distortion arranged around the icosahedron vertices instead of the face
 *   centres.
 * - **FULLER** (Fuller/Dymaxion) — minimises shape distortion but does not
 *   preserve equal area.
 * - **GNOMONIC** (icosahedral gnomonic) — not equal-area; cell edges are
 *   great-circle arcs. This is the projection H3 uses.
 *
 * @export
 * @enum {string}
 *
 * @example
 * ```ts
 * import { Projection } from 'webdggrid';
 *
 * dggs.setDggs({ projection: Projection.ISEA, ... }, 4);
 * ```
 */
export enum Projection {
    /** Icosahedral Snyder Equal Area projection — equal-area cells. */
    'ISEA' = 'ISEA',
    /** Icosahedral Vertex-oriented Equal Area projection — equal-area cells. */
    'IVEA' = 'IVEA',
    /** Fuller/Dymaxion projection — shape-preserving cells. */
    'FULLER' = 'FULLER',
    /** Icosahedral gnomonic projection — great-circle cell edges (as in H3). */
    'GNOMONIC' = 'GNOMONIC',
}

/**
 * How geographic (`[lng, lat]`) coordinates passed in and returned are
 * interpreted.
 *
 * DGGRID always builds the grid on a sphere. With `AUTHALIC_SPHERE` (the
 * default, and the only behaviour before 2.0) coordinates are taken as
 * positions on that sphere unchanged. With `WGS84` they are WGS84 geodetic
 * coordinates: latitudes are converted to the authalic sphere on input and
 * back on output, so the grid stays exactly equal-area on the ellipsoid.
 * This is what DGGRID's ellipsoidal (`…L`) presets and IGEO7v2 use.
 *
 * @enum {string}
 */
export enum Datum {
    /** Coordinates are on the grid sphere (no conversion). */
    'AUTHALIC_SPHERE' = 'AUTHALIC_SPHERE',
    /** Coordinates are WGS84 geodetic; latitudes are converted to/from authalic. */
    'WGS84' = 'WGS84',
}

/**
 * Hierarchical indexing system used by the indexing parent/children methods
 * ({@link Webdggrid.sequenceNumIndexParent},
 * {@link Webdggrid.sequenceNumIndexChildren}).
 *
 * @enum {string}
 */
export enum IndexingSystem {
    /** Z3 — pure aperture 3 hexagon grids. */
    'Z3' = 'Z3',
    /** Z7 — pure aperture 7 hexagon grids (e.g. IGEO7). */
    'Z7' = 'Z7',
    /** ZORDER — pure aperture 3 or 4 hexagon grids, and aperture 4 diamond grids. */
    'ZORDER' = 'ZORDER',
    /** QUADTREE — pure aperture 4 triangle grids (DGGRID 9.3), resolutions 0–29. */
    'QUADTREE' = 'QUADTREE',
}

/**
 * Result of {@link Webdggrid.geodesicInverse}: the shortest path between two
 * points in the grid's {@link Datum}.
 */
export interface GeodesicInverse {
    /** Length of the geodesic in km. */
    distanceKM: number;
    /**
     * Forward azimuth at the start point in degrees, clockwise from north, in
     * (-180, 180]. 0 for coincident points. At a pole it is relative to the
     * meridian of the longitude given for that point.
     */
    azimuth: number;
}

/**
 * A simple geographic coordinate expressed as latitude and longitude in
 * decimal degrees (WGS-84).
 *
 * @example
 * ```ts
 * const coord: Coordinate = { lat: 51.5, lng: -0.1 };
 * ```
 */
export interface Coordinate {
    /** Latitude in decimal degrees. Range: −90 to 90. */
    lat: number;
    /** Longitude in decimal degrees. Range: −180 to 180. */
    lng: number;
}

/**
 * VERTEX2DD coordinate representation.
 * 
 * Represents a position relative to the icosahedron vertices and triangular
 * faces in DGGRID's coordinate system.
 */
export interface Vertex2DDCoordinate {
    /** Whether to keep this vertex. */
    keep: boolean;
    /** Vertex number (0-11 for icosahedron). */
    vertNum: number;
    /** Triangle number on the icosahedron. */
    triNum: number;
    /** X coordinate within the triangle. */
    x: number;
    /** Y coordinate within the triangle. */
    y: number;
}

/**
 * GeoJSON `properties` object attached to every cell feature returned by
 * {@link Webdggrid.sequenceNumToGridFeatureCollection}.
 *
 * All numeric identifiers are `BigInt` because DGGRID cell sequence numbers
 * can exceed the safe integer range of IEEE-754 doubles at high resolutions.
 *
 * > **Note for MapLibre / Mapbox users:** structured-clone (used internally
 * > by these libraries' Web Workers) cannot serialise `BigInt`. Convert `id`
 * > to a string before calling `source.setData()`.
 */
export type DGGSGeoJsonProperty = GeoJsonProperties & {
    /**
     * The DGGS sequence number (cell ID) of this feature.
     * Unique within a given DGGS configuration and resolution.
     */
    id?: bigint;
    /** Column index in an (i, j) address scheme, if available. */
    i?: bigint;
    /** Row index in an (i, j) address scheme, if available. */
    j?: bigint;
};

/**
 * Options for the cell boundaries returned by
 * {@link Webdggrid.sequenceNumToGrid} and
 * {@link Webdggrid.sequenceNumToGridFeatureCollection}.
 */
export interface CellBoundaryOptions {
    /**
     * Pass antimeridian-crossing rings through {@link unwrapAntimeridianRing}
     * so longitudes stay contiguous (they may exceed 180°). Defaults to
     * `true`. See {@link Webdggrid.sequenceNumToGrid}.
     */
    unwrap?: boolean;
    /**
     * Number of points inserted along each cell edge (DGGRID
     * `densification`), 0–500. Densified edges follow the projection, so the
     * boundary keeps its true shape when drawn with straight lines.
     * Defaults to `0`.
     */
    densification?: number;
    /**
     * Insert the points where a cell edge crosses an icosahedron face edge
     * and bends there (DGGRID 9.2 `insert_cell_bdry_edge_crossing`). Without
     * them, an edge that spans two faces is drawn as one straight segment.
     * With `densification`, each piece between these points is densified.
     * Defaults to `false`.
     */
    edgeCrossings?: boolean;
}

/**
 * Full configuration of a Discrete Global Grid System.
 *
 * A DGGS is fully defined by its polyhedron orientation (`poleCoordinates`,
 * `azimuth`), the subdivision scheme (`aperture`), the cell shape
 * (`topology`), and the map projection (`projection`).
 *
 * Pass this object to {@link Webdggrid.setDggs} to switch between grid
 * configurations at runtime.
 *
 * @example
 * ```ts
 * const myDggs: IDGGSProps = {
 *   poleCoordinates: { lat: 58.28, lng: 11.25 }, // Snyder orientation
 *   azimuth: 0,
 *   aperture: 4,
 *   topology: Topology.HEXAGON,
 *   projection: Projection.ISEA,
 * };
 * dggs.setDggs(myDggs, 5);
 * ```
 */
export interface IDGGSProps {
    /**
     * Geographic location of the icosahedron pole used to orient the grid.
     * Changing this rotates the entire grid on the globe, which can be used
     * to minimise cell distortion over a region of interest.
     * Defaults to `{ lat: 0, lng: 0 }`.
     */
    poleCoordinates: Coordinate;
    /**
     * Azimuth of the icosahedron pole in decimal degrees.
     * Rotates the grid around the pole axis. Defaults to `0`.
     */
    azimuth: number;
    /**
     * Subdivision aperture — the number of child cells each parent cell is
     * divided into when moving to the next finer resolution.
     *
     * | Aperture | Cells at res *r* (HEXAGON/ISEA) |
     * |---|---|
     * | 3 | 2 + 10 × 3^r |
     * | 4 | 2 + 10 × 4^r |
     * | 7 | 2 + 10 × 7^r |
     *
     * Aperture `4` is the most common choice and is the default.
     * Ignored if `apertureSequence` is specified.
     */
    aperture?: 3 | 4 | 5 | 7;
    /**
     * Mixed aperture sequence (e.g., `"434747"`).
     * 
     * When specified, each character defines the aperture for that resolution level.
     * The maximum resolution is limited to the length of the sequence string.
     * 
     * **Constraints:**
     * - Only valid for `HEXAGON` topology
     * - Only characters `'3'`, `'4'`, and `'7'` are allowed
     * - SEQNUM addressing is not supported (operations will fail)
     * - Z3/Z7 hierarchical indexing is not supported
     * 
     * @example
     * ```ts
     * // Resolution 1 uses aperture 4, res 2 uses aperture 3, etc.
     * apertureSequence: "434747"
     * ```
     */
    apertureSequence?: string;
    /** Shape of each cell. See {@link Topology}. */
    topology: Topology;
    /** Projection used to map the polyhedron faces onto the sphere. See {@link Projection}. */
    projection: Projection;
    /**
     * Datum of geographic input and output coordinates. See {@link Datum}.
     * Defaults to `AUTHALIC_SPHERE`.
     */
    datum?: Datum;
    /**
     * Radius in km of the sphere the grid is built on. Only cell areas and
     * distances depend on it. `0` or omitted means the WGS84 authalic radius
     * (6371.0072 km); otherwise 1–10000. `datum: WGS84` requires the
     * authalic radius.
     */
    sphereRadiusKm?: number;
}

/**
 * A named icosahedron orientation (DGGRID `dggs_orient_preset`). Use with
 * {@link orientationPreset} to fill `poleCoordinates` and `azimuth`.
 *
 * @enum {string}
 */
export enum OrientationPreset {
    /** Snyder's ISEA orientation: vertex at 11.25° E, atan(φ)° N, azimuth 0. */
    'ISEA' = 'ISEA',
    /** The ISEA orientation shifted to 11.20° E, used by the ellipsoidal (`…L`) presets. */
    'ISEAL' = 'ISEAL',
    /**
     * Fuller's Dymaxion placement (R. W. Gray's coordinates). Vertex and face
     * numbering match H3's; used by the FULLER presets.
     */
    'DYMAXION' = 'DYMAXION',
}

// atan(φ) in degrees (DGGRID's M_ICOSA_VERT0_LAT_DEG): puts the north pole
// on an icosahedron edge midpoint. Values are DGGRID's, rounded to double.
const ICOSA_VERT0_LAT_DEG = 58.282525588538995;

const ORIENTATIONS: Record<OrientationPreset, { poleCoordinates: Coordinate; azimuth: number }> = {
    [OrientationPreset.ISEA]: { poleCoordinates: { lat: ICOSA_VERT0_LAT_DEG, lng: 11.25 }, azimuth: 0 },
    [OrientationPreset.ISEAL]: { poleCoordinates: { lat: ICOSA_VERT0_LAT_DEG, lng: 11.20 }, azimuth: 0 },
    [OrientationPreset.DYMAXION]: {
        poleCoordinates: { lat: 64.70000012793489, lng: 10.536199075467637 },
        azimuth: 125.68765089354628,
    },
};

/**
 * Returns the `poleCoordinates` and `azimuth` of a named orientation.
 *
 * @example
 * ```ts
 * dggs.setDggs({ ...orientationPreset(OrientationPreset.DYMAXION),
 *                aperture: 7, topology: Topology.HEXAGON,
 *                projection: Projection.GNOMONIC }, 5);
 * ```
 */
export function orientationPreset(preset: OrientationPreset): { poleCoordinates: Coordinate; azimuth: number } {
    const o = ORIENTATIONS[preset];
    if (!o) throw new Error(`Unknown orientation preset '${preset}'`);
    return { poleCoordinates: { ...o.poleCoordinates }, azimuth: o.azimuth };
}

/**
 * DGGRID 9.41 preset grid names (`dggs_type`) that WebDggrid supports.
 *
 * Names are `<projection><aperture><topology>` plus suffixes:
 * - `S` — spherical: authalic-sphere coordinates and the ISEA orientation.
 *   The unsuffixed legacy names (e.g. `ISEA4H`) are the same grids.
 * - `L` — ellipsoidal: WGS84 coordinates ({@link Datum.WGS84}) and the ISEAL
 *   orientation.
 * - `Z` — hierarchically indexed (Z3 / ZORDER / Z7 by aperture; ZORDER for
 *   the aperture 4 diamond presets `ISEA4DSZ`, `IVEA4DSZ`, `IVEA4DLZ`,
 *   `FULLER4DZ`).
 * - `Q` — QUADTREE indexed aperture 4 triangle grids (DGGRID 9.3):
 *   `ISEA4TSQ`, `IVEA4TSQ`, `ISEA4TLQ`, `IVEA4TLQ`, `FULLER4TQ`.
 *
 * `Z`/`Q` grids are the same as without the suffix; WebDggrid exposes every
 * index for every grid that supports it. `FULLER…S` (DGGRID 9.3) are aliases
 * of the plain `FULLER…` names.
 *
 * `IGEO7v1` is `ISEA7HSZ` and `IGEO7v2` is `ISEA7HLZ`. The mixed-aperture
 * `…43H` grids, SUPERFUND, and H3 are not supported.
 */
export type DggsPresetName =
    | `${'ISEA' | 'IVEA'}${'3H' | '4H' | '7H' | '4T' | '4D'}${'' | 'S' | 'L'}`
    | `${'ISEA' | 'IVEA'}${'3H' | '4H' | '7H'}${'S' | 'L'}Z`
    | 'ISEA4DSZ' | 'IVEA4DSZ' | 'IVEA4DLZ' | 'FULLER4DZ'
    | `${'ISEA' | 'IVEA'}4T${'S' | 'L'}Q` | 'FULLER4TQ'
    | `FULLER${'3H' | '4H' | '7H' | '4T' | '4D'}${'' | 'S'}`
    | 'IGEO7v1' | 'IGEO7v2' | 'PLANETRISK';

// Indexed triangle/diamond presets added in DGGRID 9.3. Hexagon Z presets
// are the S/L forms of every ISEA/IVEA hexagon grid; these are listed
// one by one, as DGGRID does.
const INDEXED_TD_PRESETS = new Set([
    'ISEA4DSZ', 'IVEA4DSZ', 'IVEA4DLZ', 'FULLER4DZ',
    'ISEA4TSQ', 'IVEA4TSQ', 'ISEA4TLQ', 'IVEA4TLQ', 'FULLER4TQ',
]);

/**
 * Returns the {@link IDGGSProps} of a DGGRID preset grid (DGGRID's
 * `dggs_type`), for {@link Webdggrid.setDggs}.
 *
 * Unlike DGGRID, `IVEA…` names without `S`/`L` are accepted as the spherical
 * grids, and the bare name `IGEO7` is rejected: DGGRID 9.1 changed it from
 * `IGEO7v1` to `IGEO7v2`, so say which one you mean.
 *
 * @example
 * ```ts
 * import { Webdggrid, dggsPreset } from 'webdggrid/Webdggrid';
 *
 * const dggs = await Webdggrid.load();
 * dggs.setDggs(dggsPreset('IGEO7v2'), 9);   // ISEA7H on WGS84
 * ```
 *
 * @throws If the name is not a supported preset.
 */
export function dggsPreset(name: DggsPresetName): IDGGSProps {
    let grid = String(name).toUpperCase();
    if (grid === 'IGEO7V1') grid = 'ISEA7HSZ';
    else if (grid === 'IGEO7V2') grid = 'ISEA7HLZ';
    else if (grid === 'IGEO7')
        throw new Error("Preset 'IGEO7' is ambiguous since DGGRID 9.1: use 'IGEO7v1' (authalic sphere) or 'IGEO7v2' (WGS84)");

    if (grid === 'PLANETRISK') {
        return {
            ...orientationPreset(OrientationPreset.ISEA),
            aperture: 4,
            apertureSequence: '43334777777777777777777',
            topology: Topology.HEXAGON,
            projection: Projection.ISEA,
        };
    }

    const m = /^(ISEA|IVEA|FULLER)([347])([HTD])(S|L)?(Z|Q)?$/.exec(grid);
    const fuller = m?.[1] === 'FULLER';
    const hexZ = m?.[3] === 'H' && m[5] === 'Z' && !!m[4] && !fuller;  // ISEA3HSZ, IVEA7HLZ, ...
    const valid = m && (m[3] === 'H' || m[2] === '4')                  // T and D are aperture 4 only
        && !(fuller && m[4] === 'L')                                    // FULLER is spherical only
        && (!m[5] || hexZ || INDEXED_TD_PRESETS.has(grid));             // Z/Q: listed forms only
    if (!m || !valid) throw new Error(`Unknown or unsupported DGGS preset '${name}'`);

    const ellipsoidal = m[4] === 'L';
    const orientation = fuller ? OrientationPreset.DYMAXION
        : ellipsoidal ? OrientationPreset.ISEAL : OrientationPreset.ISEA;
    const topology = { H: Topology.HEXAGON, T: Topology.TRIANGLE, D: Topology.DIAMOND }[m[3] as 'H' | 'T' | 'D'];

    return {
        ...orientationPreset(orientation),
        aperture: Number(m[2]) as 3 | 4 | 7,
        topology,
        projection: m[1] as Projection,
        datum: ellipsoidal ? Datum.WGS84 : Datum.AUTHALIC_SPHERE,
    };
}

/**
 * Rewraps a polygon ring that crosses the antimeridian so that all longitudes
 * are in a contiguous range. The output longitudes may fall outside
 * [-180, 180] — that's intentional, and is the format expected by MapLibre
 * GL / Mapbox GL globe projection for antimeridian cells. For renderers that
 * require standard [-180, 180] coordinates, run a final modulo step
 * downstream.
 *
 * Walks consecutive vertices and accumulates a ±360 offset whenever the
 * longitude delta between neighbours exceeds 180° (the only meaningful sign
 * of an antimeridian crossing). This keeps the traversal direction faithful
 * even for polar caps, which span a full 360° in lon and were broken by the
 * previous "negative-to-positive" rewrite.
 */
export function unwrapAntimeridianRing(ring: Position[]): Position[] {
    if (ring.length === 0) return ring;
    const out: Position[] = [[ring[0][0], ring[0][1]]];
    let offset = 0;
    for (let i = 1; i < ring.length; i++) {
        const prev = ring[i - 1][0];
        const curr = ring[i][0];
        const delta = curr - prev;
        if (delta >  180) offset -= 360;
        else if (delta < -180) offset += 360;
        out.push([curr + offset, ring[i][1]]);
    }
    return out;
}

const DEFAULT_RESOLUTION = 1;
const DEFAULT_DGGS = {
    poleCoordinates: { lat: 0, lng: 0 },
    azimuth: 0,
    topology: Topology.HEXAGON,
    projection: Projection.ISEA,
    aperture: 4
} as IDGGSProps;

/**
 * Main entry point for the WebDggrid library.
 *
 * `Webdggrid` wraps the DGGRID C++ library compiled to WebAssembly and exposes
 * methods for:
 * - **Grid configuration** — choose topology, projection, aperture, and
 *   resolution via {@link setDggs} / {@link setResolution}.
 * - **Coordinate conversion** — convert between geographic coordinates and
 *   DGGS cell IDs (sequence numbers) with {@link geoToSequenceNum} and
 *   {@link sequenceNumToGeo}.
 * - **Grid geometry** — retrieve the polygon boundary of any cell with
 *   {@link sequenceNumToGrid} or export a ready-to-render GeoJSON
 *   `FeatureCollection` with {@link sequenceNumToGridFeatureCollection}.
 * - **Grid statistics** — query cell counts, areas, and spacings with
 *   {@link nCells}, {@link cellAreaKM}, and {@link cellDistKM}.
 *
 * ## Quick start
 *
 * ```ts
 * import { Webdggrid } from 'webdggrid';
 *
 * const dggs = await Webdggrid.load();
 *
 * // Convert a geographic point to its DGGS cell ID at resolution 5
 * const [cellId] = dggs.geoToSequenceNum([[-73.9857, 40.7484]], 5);
 *
 * // Get the polygon boundary of that cell as GeoJSON
 * const geojson = dggs.sequenceNumToGridFeatureCollection([cellId], 5);
 * ```
 *
 * ## Lifecycle
 *
 * The WASM module is a singleton. Call {@link Webdggrid.load} once and reuse
 * the returned instance throughout your application. Call
 * {@link Webdggrid.unload} when you are completely done to free memory.
 */
export class Webdggrid {

    /**
     * The active DGGS configuration used by all conversion and statistics
     * methods. Change it at any time via {@link setDggs}.
     *
     * Defaults to ISEA4H (ISEA projection, aperture 4, hexagon topology,
     * pole at 0° N 0° E, azimuth 0°).
     */
    dggs: IDGGSProps = DEFAULT_DGGS;

    /**
     * The active grid resolution. Higher values produce finer, smaller cells.
     * The valid range depends on the aperture — for aperture 4 the practical
     * limit is around resolution 15 before cell counts become unwieldy.
     *
     * Change via {@link setResolution} or pass an explicit `resolution`
     * argument to any conversion method.
     *
     * Defaults to `1`.
     */
    resolution: number = DEFAULT_RESOLUTION;

    private constructor(protected _module: any) {
        this._module = Webdggrid._withErrorMessages(_module);
    }

    /**
     * Wrap the WASM module so a C++ exception thrown by any of its functions
     * reaches the caller as an `Error` carrying the C++ message (the original
     * exception is kept as `cause`). Without this, callers get a bare object
     * holding an exception pointer.
     * @internal
     */
    private static _withErrorMessages(module: any): any {
        const wrapped = new Map<PropertyKey, unknown>();
        return new Proxy(module, {
            get(target, prop, receiver) {
                const value = Reflect.get(target, prop, receiver);
                if (typeof value !== 'function' || prop === 'getExceptionMessage') {
                    return value;
                }
                if (!wrapped.has(prop)) {
                    wrapped.set(prop, (...args: unknown[]) => {
                        try {
                            return value.apply(target, args);
                        } catch (e) {
                            const ptr = typeof e === 'number' ? e : (e as { excPtr?: number } | null)?.excPtr;
                            if (typeof ptr !== 'number') throw e;
                            throw new Error(target.getExceptionMessage(ptr), { cause: e });
                        }
                    });
                }
                return wrapped.get(prop);
            },
        });
    }

    /**
     * Compiles and instantiates the DGGRID WebAssembly module.
     *
     * This is the only way to construct a `Webdggrid` instance. The method is
     * asynchronous because WebAssembly compilation is prohibited on the main
     * thread for buffers larger than 4 KB.
     *
     * ```ts
     * const dggs = await Webdggrid.load();
     * ```
     *
     * ::: info
     * In general WebAssembly compilation is disallowed on the main thread if
     * the buffer size is larger than 4 KB, hence forcing `load` to be
     * asynchronous.
     * :::
     *
     * @returns A promise that resolves to a fully initialised `Webdggrid` instance.
     */
    static load(): Promise<typeof Webdggrid> {
        return loadWasm().then((module: any) => {
            return new Webdggrid(module);
        }).catch(console.log);
    }

    /**
     * Releases the compiled WASM instance and frees its memory.
     *
     * Call this when your application no longer needs the library. After
     * calling `unload`, any existing `Webdggrid` instances become unusable —
     * you must call {@link load} again to create a new one.
     */
    static unload() {
        unloadWasm();
    }

    /**
     * Returns the version string of the underlying DGGRID C++ library.
     *
     * ```ts
     * console.log(dggs.version()); // e.g. "9.41"
     * ```
     *
     * @returns The DGGRID C++ library version string.
     */
    version(): string {
        return this._module.dggridVersion();
    }

    /**
     * Sets both the DGGS configuration and the resolution in one call.
     *
     * All subsequent conversion and statistics methods will use this
     * configuration unless they receive an explicit `resolution` argument.
     *
     * ```ts
     * dggs.setDggs({
     *   poleCoordinates: { lat: 0, lng: 0 },
     *   azimuth: 0,
     *   aperture: 4,
     *   topology: Topology.HEXAGON,
     *   projection: Projection.ISEA,
     * }, 5);
     * ```
     *
     * @param dggs - The new DGGS configuration. Defaults to ISEA4H at pole (0,0).
     * @param resolution - The new resolution level. Defaults to `1`.
     */
    setDggs(dggs: IDGGSProps = DEFAULT_DGGS, resolution: number = DEFAULT_RESOLUTION) {
        this.dggs = dggs;
        this.resolution = resolution;
    }

    /**
     * Returns the currently active grid resolution.
     *
     * ```ts
     * dggs.setResolution(7);
     * console.log(dggs.getResolution()); // 7
     * ```
     *
     * @returns The current resolution level.
     */
    getResolution(): number {
        return this.resolution;
    }

    /**
     * Sets the grid resolution used by default in all conversion and
     * statistics methods.
     *
     * ```ts
     * dggs.setResolution(5);
     * const count = dggs.nCells(); // uses resolution 5
     * ```
     *
     * @param resolution - The new resolution level. Must be a positive integer.
     */
    setResolution(resolution: number) {
        this.resolution = resolution;
    }

    /**
     * Internal test helper that invokes the WASM module's `_main` entry point.
     * Not intended for production use.
     * @internal
     */
    _main() {
        return this._module._main();
    }

    /**
     * Returns the total number of cells that tile the entire globe at the
     * given resolution under the current DGGS configuration.
     *
     * Cell counts grow exponentially with resolution. For the default ISEA4H
     * grid:
     *
     * | Resolution | Approx. cell count |
     * |---|---|
     * | 1 | 42 |
     * | 2 | 162 |
     * | 3 | 642 |
     * | 4 | 2 562 |
     * | 5 | 10 242 |
     * | 6 | 40 962 |
     *
     * ```ts
     * const total = dggs.nCells(3); // 642
     * ```
     *
     * @param resolution - Resolution level to query. Defaults to the instance's
     *   current {@link resolution}.
     * @returns Total number of cells at the given resolution.
     */
    nCells(resolution: number = DEFAULT_RESOLUTION): number {
        const cellCount = this._module.nCells(
            ...this._getParams(resolution)
        );

        return cellCount as number;
    }

    /**
     * Returns the average area of a single cell in square kilometres at the
     * given resolution.
     *
     * Because ISEA guarantees equal-area cells, all cells have the same area
     * when using the `ISEA` projection. With `FULLER` the value is an average.
     *
     * ```ts
     * const areakm2 = dggs.cellAreaKM(5);
     * ```
     *
     * @param resolution - Resolution level to query. Defaults to the instance's
     *   current {@link resolution}.
     * @returns Average cell area in km².
     */
    cellAreaKM(resolution: number = DEFAULT_RESOLUTION): number {
        const cellCount = this._module.cellAreaKM(
            ...this._getParams(resolution)
        );

        return cellCount as number;
    }

    /**
     * Returns the average centre-to-centre distance between neighbouring cells
     * in kilometres at the given resolution.
     *
     * This is useful for estimating spatial join radii or selecting a
     * resolution that matches a target spatial scale.
     *
     * ```ts
     * const spacingKm = dggs.cellDistKM(5);
     * ```
     *
     * @param resolution - Resolution level to query. Defaults to the instance's
     *   current {@link resolution}.
     * @returns Average cell spacing in km.
     */
    cellDistKM(resolution: number = DEFAULT_RESOLUTION): number {
        const cellCount = this._module.cellDistKM(
            ...this._getParams(resolution)
        );

        return cellCount as number;
    }

    /**
     * Returns the characteristic length scale (CLS) of the grid at the given
     * resolution — defined as the square root of the average cell area.
     *
     * CLS provides a single scalar that summarises the spatial granularity of
     * the grid, useful for comparing resolutions across different DGGS
     * configurations.
     *
     * ```ts
     * const cls = dggs.gridStatCLS(4);
     * ```
     *
     * @param resolution - Resolution level to query. Defaults to the instance's
     *   current {@link resolution}.
     * @returns Grid CLS value.
     */
    gridStatCLS(resolution: number = DEFAULT_RESOLUTION): number {
        const cellCount = this._module.gridStatCLS(
            ...this._getParams(resolution)
        );

        return cellCount as number;
    }

    /**
     * Returns the distance in kilometres from each point in `from` to the
     * point at the same index in `to`, in the grid's {@link Datum}:
     *
     * - `AUTHALIC_SPHERE` — great-circle distance on the grid sphere (see
     *   {@link IDGGSProps.sphereRadiusKm}).
     * - `WGS84` — geodesic distance on the WGS84 ellipsoid (DGGRID 9.31
     *   `DgGeodesic`, which converges for every pair of points, antipodal
     *   ones included).
     *
     * ```ts
     * dggs.setDggs({ ...dggs.dggs, datum: Datum.WGS84 }, 5);
     * const [km] = dggs.geoDistanceKM([[-74.006, 40.7128]], [[-0.1276, 51.5072]]);
     * ```
     *
     * @param from - `[lng, lat]` start points.
     * @param to - `[lng, lat]` end points, one per start point.
     * @returns One distance in km per pair.
     * @throws If the arrays differ in length or a coordinate is out of range.
     */
    geoDistanceKM(from: Position[], to: Position[]): number[] {
        if (from.length !== to.length) {
            throw new Error('from and to must have the same length');
        }
        try {
            return Array.from(this._module.GEO_distanceKM(
                ...this._getParams(this.resolution),
                from.map((c) => c[0]),
                from.map((c) => c[1]),
                to.map((c) => c[0]),
                to.map((c) => c[1])
            ) as Float64Array);
        } catch (e) {
            throw new Error(this._exceptionMessage(e), { cause: e });
        }
    }

    /**
     * Solves the inverse geodesic problem for each pair of points in the
     * grid's {@link Datum}: the length of the shortest path from `from[i]` to
     * `to[i]` and its forward azimuth at `from[i]` (DGGRID 9.31). On the
     * authalic sphere that path is a great circle; on `WGS84` it is the
     * ellipsoidal geodesic.
     *
     * ```ts
     * const [{ distanceKM, azimuth }] = dggs.geodesicInverse(
     *     [[-74.006, 40.7128]], [[-0.1276, 51.5072]]);
     * ```
     *
     * @param from - `[lng, lat]` start points.
     * @param to - `[lng, lat]` end points, one per start point.
     * @returns One {@link GeodesicInverse} per pair.
     * @throws If the arrays differ in length or a coordinate is out of range.
     */
    geodesicInverse(from: Position[], to: Position[]): GeodesicInverse[] {
        if (from.length !== to.length) {
            throw new Error('from and to must have the same length');
        }
        let r: Float64Array;
        try {
            r = this._module.GEO_geodesicInverse(
                ...this._getParams(this.resolution),
                from.map((c) => c[0]),
                from.map((c) => c[1]),
                to.map((c) => c[0]),
                to.map((c) => c[1])
            ) as Float64Array;
        } catch (e) {
            throw new Error(this._exceptionMessage(e), { cause: e });
        }
        const n = from.length;
        return Array.from({ length: n }, (_, i) => ({
            distanceKM: r[i],
            azimuth: r[n + i],
        }));
    }

    /**
     * Solves the direct geodesic problem in the grid's {@link Datum}: the
     * point reached by travelling `distancesKM[i]` from `from[i]` along
     * `azimuths[i]` (degrees clockwise from north) (DGGRID 9.31). A negative
     * distance travels the opposite way.
     *
     * ```ts
     * // 100 km due east of Null Island
     * const [[lng, lat]] = dggs.geodesicDirect([[0, 0]], [90], [100]);
     * ```
     *
     * @param from - `[lng, lat]` start points.
     * @param azimuths - Start azimuths in degrees, one per point.
     * @param distancesKM - Distances in km, one per point.
     * @returns The destination `[lng, lat]` of each point, longitude in
     *   [-180, 180].
     * @throws If the arrays differ in length or an input is out of range or
     *   not finite.
     */
    geodesicDirect(from: Position[], azimuths: number[], distancesKM: number[]): Position[] {
        if (azimuths.length !== from.length || distancesKM.length !== from.length) {
            throw new Error('from, azimuths and distancesKM must have the same length');
        }
        let r: Float64Array;
        try {
            r = this._module.GEO_geodesicDirect(
                ...this._getParams(this.resolution),
                from.map((c) => c[0]),
                from.map((c) => c[1]),
                azimuths,
                distancesKM
            ) as Float64Array;
        } catch (e) {
            throw new Error(this._exceptionMessage(e), { cause: e });
        }
        const n = from.length;
        return Array.from({ length: n }, (_, i) => [r[i], r[n + i]]);
    }

    /**
     * Returns the area in km² of each cell, measured with geodesic edges in
     * the grid's {@link Datum} (DGGRID 9.31): great-circle edges on the grid
     * sphere for `AUTHALIC_SPHERE`, ellipsoidal geodesics for `WGS84`.
     *
     * Unlike {@link cellAreaKM}, the average area of a cell at a resolution,
     * this measures each cell's own boundary. On an equal-area projection
     * the values are close to the average (pentagons are 5/6 of a hexagon);
     * the small differences come from measuring geodesic rather than
     * projected edges. Add `densification` to follow the projected edges
     * more closely.
     *
     * ```ts
     * const [km2] = dggs.sequenceNumToAreaKM([1n], 5, { densification: 10 });
     * ```
     *
     * @param sequenceNum - Array of `BigInt` cell IDs.
     * @param resolution - Resolution of the IDs. Defaults to the instance's
     *   current {@link resolution}.
     * @param options - `densification`: points inserted along each cell edge
     *   before measuring, 0–500 (default 0).
     * @returns One area in km² per cell.
     * @throws If an ID is out of range or `densification` is not 0–500.
     */
    sequenceNumToAreaKM(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION,
        options: { densification?: number } = {}
    ): number[] {
        const { densification = 0 } = options;
        try {
            return Array.from(this._module.SeqNumAreaKM2(
                ...this._getParams(resolution),
                densification,
                sequenceNum
            ) as Float64Array);
        } catch (e) {
            throw new Error(this._exceptionMessage(e), { cause: e });
        }
    }

    /**
     * Converts an array of geographic coordinates to their corresponding DGGS
     * cell sequence numbers (cell IDs) at the given resolution.
     *
     * Each coordinate is mapped to the single cell whose boundary contains it.
     * Multiple coordinates that fall within the same cell will return the same
     * sequence number.
     *
     * Coordinates must be supplied in **`[lng, lat]`** order (GeoJSON
     * convention), **not** `[lat, lng]`.
     *
     * ```ts
     * // New York City
     * const ids = dggs.geoToSequenceNum([[-74.006, 40.7128]], 5);
     * console.log(ids); // [12345n]
     *
     * // Multiple points at once
     * const ids2 = dggs.geoToSequenceNum(
     *   [[-74.006, 40.7128], [2.3522, 48.8566]],
     *   5
     * );
     * ```
     *
     * @param coordinates - Array of `[lng, lat]` pairs in decimal degrees.
     * @param resolution - Resolution at which to perform the lookup. Defaults
     *   to the instance's current {@link resolution}.
     * @returns Array of `BigInt` sequence numbers, one per input coordinate,
     *   in the same order.
     */
    geoToSequenceNum(
        coordinates: number[][],
        resolution: number = DEFAULT_RESOLUTION
    ): bigint[] {
        const xCoords = coordinates.map((coord) => coord[0]);
        const yCoords = coordinates.map((coord) => coord[1]);

        const resultArray = this._module.DgGEO_to_SEQNUM(
            ...this._getParams(resolution),
            xCoords,
            yCoords
        );

        return resultArray;
    }

    /**
     * Converts an array of DGGS cell sequence numbers to the geographic
     * coordinates of their centroids.
     *
     * The returned coordinates are in **`[lng, lat]`** order (GeoJSON
     * convention).
     *
     * ```ts
     * const centroids = dggs.sequenceNumToGeo([1n, 2n, 3n], 3);
     * // [[lng0, lat0], [lng1, lat1], [lng2, lat2]]
     * ```
     *
     * @param sequenceNum - Array of `BigInt` cell IDs to look up.
     * @param resolution - Resolution at which the IDs were generated. Defaults
     *   to the instance's current {@link resolution}.
     * @returns Array of `[lng, lat]` centroid positions, one per input ID, in
     *   the same order.
     * @throws If an ID is not a cell of the grid at this resolution (valid IDs
     *   are `1` to {@link nCells}).
     */
    sequenceNumToGeo(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION
    ): Position[] {
        const resultArray = this._module.SEQNUM_to_GEO(
            ...this._getParams(resolution),
            sequenceNum
        );

        const size = resultArray.length / 2;
        const arrayOfArrays: number[][] = [];
        for (let i = 0; i < size; i += 1) {
            arrayOfArrays.push([resultArray[i], resultArray[i + size]]);
        }

        return arrayOfArrays;
    }

    /**
     * Snaps an array of geographic coordinates to the centroid of the DGGS
     * cell that contains each point.
     *
     * This is equivalent to calling {@link geoToSequenceNum} followed by
     * {@link sequenceNumToGeo} but is more efficient because it avoids
     * returning the intermediate sequence numbers.
     *
     * Useful for spatial aggregation: all points that fall within the same
     * cell will map to the identical centroid coordinate.
     *
     * Coordinates must be in **`[lng, lat]`** order.
     *
     * ```ts
     * const snapped = dggs.geoToGeo(
     *   [[-74.006, 40.7128], [-74.010, 40.720]],
     *   5
     * );
     * // Both points snap to the same centroid if they share a cell
     * ```
     *
     * @param coordinates - Array of `[lng, lat]` pairs in decimal degrees.
     * @param resolution - Resolution at which to perform the snapping. Defaults
     *   to the instance's current {@link resolution}.
     * @returns Array of `[lng, lat]` cell centroid positions, one per input
     *   coordinate, in the same order.
     */
    geoToGeo(
        coordinates: number[][],
        resolution: number = DEFAULT_RESOLUTION
    ): Position[] {
        const xCoords = coordinates.map((coord) => coord[0]);
        const yCoords = coordinates.map((coord) => coord[1]);

        const resultArray = this._module.GEO_to_GEO(
            ...this._getParams(resolution),
            xCoords,
            yCoords
        );

        const size = resultArray.length / 2;
        const arrayOfArrays: number[][] = [];
        for (let i = 0; i < size; i += 1) {
            arrayOfArrays.push([resultArray[i], resultArray[i + size]]);
        }

        return arrayOfArrays;
    }

    /**
     * Returns the polygon boundary vertices for each cell in `sequenceNum`.
     *
     * Each cell is represented as an array of `[lng, lat]` vertex positions.
     * The ring is **not** automatically closed (the first and last vertex are
     * different) — close it yourself if your renderer requires it.
     *
     * Prefer {@link sequenceNumToGridFeatureCollection} when you need
     * GeoJSON output ready for a mapping library.
     *
     * ```ts
     * const rings = dggs.sequenceNumToGrid([1n, 2n], 3);
     * // rings[0] = [[lng0,lat0], [lng1,lat1], ..., [lng5,lat5]]  (hexagon)
     * ```
     *
     * @param sequenceNum - Array of `BigInt` cell IDs whose boundaries to
     *   retrieve.
     * @param resolution - Resolution at which the IDs were generated. Defaults
     *   to the instance's current {@link resolution}.
     * @param options - {@link CellBoundaryOptions}, or a boolean for
     *   `unwrap` alone. When `unwrap` is `true` (default),
     *   antimeridian-crossing rings are passed through
     *   {@link unwrapAntimeridianRing} so longitudes stay contiguous (lons may
     *   exceed 180°). Required by MapLibre GL / Mapbox GL globe projection.
     *   Set it to `false` to receive the raw DGGRID output in `[-180, 180]` —
     *   required by Cesium's `GeoJsonDataSource` (which internally normalises
     *   lons and breaks polar caps under unwrap), and by any sphere-aware
     *   renderer that interpolates edges as great-circle arcs.
     *   `densification` and `edgeCrossings` add points along the edges.
     * @returns A 2-D array: `result[i]` is the vertex ring of `sequenceNum[i]`.
     *   Each vertex is a `[lng, lat]` position.
     * @throws If the WASM module encounters an invalid cell ID.
     */
    sequenceNumToGrid(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION,
        options: boolean | CellBoundaryOptions = true
    ): Position[][] {
        const {
            unwrap = true,
            densification = 0,
            edgeCrossings = false,
        } = typeof options === 'boolean' ? { unwrap: options } : options;
        const inputSize = sequenceNum.length;

        let resultArray;
        try {
            resultArray = this._module.SeqNumGrid(
                ...this._getParams(resolution),
                densification,
                edgeCrossings,
                sequenceNum
            );
        } catch (e) {
            const message = this._exceptionMessage(e);
            console.error(message);
            throw new Error(message, { cause: e });
        }

        const allShapeVertexes = resultArray.slice(0, inputSize);

        const sumVertexes = allShapeVertexes.reduce((accumulator, currentValue) => {
            return accumulator + currentValue;
        }, 0);

        const featureSet: Position[][] = [];

        let xOffset = inputSize;
        let yOffset = inputSize + sumVertexes;
        for (let i = 0; i < allShapeVertexes.length; i += 1) {
            const numVertexes = allShapeVertexes[i];

            const coordinates: Position[] = [];
            for (let j = 0; j < numVertexes; j += 1) {
                coordinates.push([resultArray[xOffset + j], resultArray[yOffset + j]]);
            }
            featureSet.push(unwrap ? unwrapAntimeridianRing(coordinates) : coordinates);
            xOffset += numVertexes;
            yOffset += numVertexes;
        }

        return featureSet;
    }

    /**
     * Converts an array of DGGS cell IDs into a GeoJSON `FeatureCollection`
     * where each `Feature` is a `Polygon` representing the cell boundary.
     *
     * This is the primary method for rendering DGGS cells with mapping
     * libraries such as MapLibre GL JS, Leaflet, or deck.gl.
     *
     * Each feature includes:
     * - `geometry` — a closed `Polygon` in `[lng, lat]` coordinate order.
     * - `id` — the cell sequence number (converted to `string` recommended
     *   before passing to MapLibre to avoid BigInt serialisation errors).
     * - `properties.id` — same value as `id`, accessible inside layer
     *   expressions.
     *
     * ```ts
     * const ids = dggs.geoToSequenceNum([[-74.006, 40.7128]], 5);
     * const fc  = dggs.sequenceNumToGridFeatureCollection(ids, 5);
     *
     * // MapLibre / structured-clone safe: convert BigInt → string
     * fc.features.forEach(f => {
     *   if (typeof f.id === 'bigint') f.id = f.id.toString();
     *   if (f.properties?.id) f.properties.id = f.properties.id.toString();
     * });
     *
     * map.getSource('grid').setData(fc);
     * ```
     *
     * @param sequenceNum - Array of `BigInt` cell IDs to convert.
     * @param resolution - Resolution at which the IDs were generated. Defaults
     *   to the instance's current {@link resolution}.
     * @param options - Forwarded to {@link sequenceNumToGrid}: a boolean for
     *   `unwrap` (default `true`, MapLibre-style; pass `false` for Cesium and
     *   other great-circle-arc renderers), or {@link CellBoundaryOptions}.
     * @returns A GeoJSON `FeatureCollection` of `Polygon` features, one per
     *   input cell ID.
     */
    sequenceNumToGridFeatureCollection(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION,
        options: boolean | CellBoundaryOptions = true
    ): FeatureCollection<Polygon, DGGSGeoJsonProperty> {

        const coordinatesArray = this.sequenceNumToGrid(sequenceNum, resolution, options);

        const features = coordinatesArray.map((coordinates, index) => {
            const seqNum = sequenceNum[index];
            return {
                type: 'Feature',
                geometry: {
                    type: 'Polygon',
                    coordinates: [coordinates]
                },
                id: seqNum as unknown as number,
                properties: {
                    id: seqNum
                } as DGGSGeoJsonProperty
            } as Feature<Polygon, DGGSGeoJsonProperty>;
        });

        return {
            type: 'FeatureCollection',
            features,
        };
    }

    /**
     * Returns all neighboring cells (sharing an edge) for each input cell.
     *
     * For hexagonal grids, each interior cell typically has 6 neighbors.
     * Pentagon cells and boundary cells may have fewer. Triangle topology
     * is not supported by the underlying DGGRID library.
     *
     * The output is a 2-D array: `result[i]` contains all neighbors of
     * `sequenceNum[i]`.
     *
     * ```ts
     * const neighbors = dggs.sequenceNumNeighbors([123n], 5);
     * // neighbors[0] = [122n, 124n, 125n, 126n, 127n, 128n]
     * ```
     *
     * ::: warning
     * Triangle topology is **not supported**. Attempting to retrieve neighbors
     * for a TRIANGLE grid will throw an error.
     * :::
     *
     * @param sequenceNum - Array of `BigInt` cell IDs whose neighbors to find.
     * @param resolution - Resolution at which the IDs were generated. Defaults
     *   to the instance's current {@link resolution}.
     * @returns A 2-D array of `BigInt[]`: `result[i]` is the array of neighbor
     *   IDs for `sequenceNum[i]`.
     * @throws If Triangle topology is used or if an invalid cell ID is provided.
     */
    sequenceNumNeighbors(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION
    ): bigint[][] {
        if (this.dggs.topology === Topology.TRIANGLE) {
            throw new Error('Neighbor detection is not supported for TRIANGLE topology');
        }

        try {
            const resultArray = this._module.SEQNUMS_neighbors(
                ...this._getParams(resolution),
                sequenceNum
            );

            // The result is a flat array with format:
            // [count0, count1, ..., countN, neighbor0_0, neighbor0_1, ..., neighbor0_(count0-1), neighbor1_0, ...]
            const inputSize = sequenceNum.length;
            const counts = resultArray.slice(0, inputSize);
            const neighbors: bigint[][] = [];

            let offset = inputSize;
            for (let i = 0; i < inputSize; i++) {
                const count = Number(counts[i]);
                neighbors.push(resultArray.slice(offset, offset + count));
                offset += count;
            }

            return neighbors;
        } catch (e) {
            const message = this._exceptionMessage(e);
            console.error(message);
            throw new Error(message, { cause: e });
        }
    }

    /**
     * Returns the parent cell at the next coarser resolution (resolution - 1)
     * for each input cell.
     *
     * The parent-child relationship forms a hierarchical index structure. For
     * aperture 4 grids, each parent contains 4 children; for aperture 7, each
     * parent contains 7 children.
     *
     * ```ts
     * const parents = dggs.sequenceNumParent([123n, 456n], 5);
     * // parents = [30n, 114n]  (at resolution 4)
     * ```
     *
     * ::: info
     * Calling this method at resolution 0 will throw an error because there
     * are no cells at resolution -1.
     * :::
     *
     * @param sequenceNum - Array of `BigInt` cell IDs whose parents to find.
     * @param resolution - Resolution at which the input IDs were generated.
     *   Must be > 0. Defaults to the instance's current {@link resolution}.
     * @returns Array of `BigInt` parent cell IDs at resolution - 1, one per
     *   input cell, in the same order.
     * @throws If resolution is 0 or if an invalid cell ID is provided.
     */
    sequenceNumParent(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION
    ): bigint[] {
        if (resolution <= 0) {
            throw new Error('Cannot get parent at resolution 0 or below');
        }

        try {
            const resultArray = this._module.SEQNUMS_parents(
                ...this._getParams(resolution),
                sequenceNum
            );

            return resultArray;
        } catch (e) {
            const message = this._exceptionMessage(e);
            console.error(message);
            throw new Error(message, { cause: e });
        }
    }

    /**
     * Returns **all** parent cells that touch each input cell at the coarser
     * resolution (resolution - 1).
     *
     * Unlike {@link sequenceNumParent} which returns only the primary
     * (containing) parent, this method returns every parent cell whose area
     * overlaps with the child cell. For interior cells this is typically 1;
     * for cells on a parent boundary it may be 2 or more.
     *
     * The **first element** of each inner array is always the primary
     * (containing) parent — the same value returned by
     * {@link sequenceNumParent}.
     *
     * ```ts
     * const allParents = dggs.sequenceNumAllParents([256n], 3);
     * // allParents[0] = [65n, 66n]  — 65 is the containing parent,
     * //                               66 is a touching neighbor parent
     * ```
     *
     * @param sequenceNum - Array of `BigInt` cell IDs to query.
     * @param resolution - Resolution at which the input IDs were generated
     *   (must be > 0). Defaults to the instance's current {@link resolution}.
     * @returns A 2-D array: `result[i]` contains all parent cell IDs that
     *   touch `sequenceNum[i]`, with the primary parent first.
     * @throws If `resolution` is 0 or negative, or if an invalid cell ID is
     *   provided.
     */
    sequenceNumAllParents(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION
    ): bigint[][] {
        if (resolution <= 0) {
            throw new Error('Cannot get parents at resolution 0 or below');
        }

        try {
            const resultArray = this._module.SEQNUMS_all_parents(
                ...this._getParams(resolution),
                sequenceNum
            );

            // Convert from JS array of arrays to bigint[][]
            const result: bigint[][] = [];
            for (let i = 0; i < resultArray.length; i++) {
                const inner: bigint[] = [];
                for (let j = 0; j < resultArray[i].length; j++) {
                    inner.push(resultArray[i][j]);
                }
                result.push(inner);
            }
            return result;
        } catch (e) {
            const message = this._exceptionMessage(e);
            console.error(message);
            throw new Error(message, { cause: e });
        }
    }

    /**
     * Returns all child cells at the next finer resolution (resolution + 1)
     * for each input cell.
     *
     * The number of children depends on the aperture:
     * - Aperture 3: 3 children per parent
     * - Aperture 4: 4 children per parent
     * - Aperture 7: 7 children per parent
     *
     * The output is a 2-D array: `result[i]` contains all children of
     * `sequenceNum[i]`.
     *
     * ```ts
     * const children = dggs.sequenceNumChildren([30n], 4);
     * // children[0] = [120n, 121n, 122n, 123n]  (at resolution 5, aperture 4)
     * ```
     *
     * ::: info
     * Children always include both boundary and interior cells. The returned
     * cells completely cover the parent cell's area.
     * :::
     *
     * @param sequenceNum - Array of `BigInt` cell IDs whose children to find.
     * @param resolution - Resolution at which the input IDs were generated.
     *   Defaults to the instance's current {@link resolution}.
     * @returns A 2-D array of `BigInt[]`: `result[i]` is the array of child
     *   IDs for `sequenceNum[i]` at resolution + 1.
     * @throws If an invalid cell ID is provided or if the maximum resolution
     *   is exceeded.
     */
    sequenceNumChildren(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION
    ): bigint[][] {
        try {
            const resultArray = this._module.SEQNUMS_children(
                ...this._getParams(resolution),
                sequenceNum
            );

            // The result is a flat array with format:
            // [count0, count1, ..., countN, child0_0, child0_1, ..., child0_(count0-1), child1_0, ...]
            const inputSize = sequenceNum.length;
            const counts = resultArray.slice(0, inputSize);
            const children: bigint[][] = [];

            let offset = inputSize;
            for (let i = 0; i < inputSize; i++) {
                const count = Number(counts[i]);
                children.push(resultArray.slice(offset, offset + count));
                offset += count;
            }

            return children;
        } catch (e) {
            const message = this._exceptionMessage(e);
            console.error(message);
            throw new Error(message, { cause: e });
        }
    }

    /**
     * Returns the **indexing parent** of each input cell at resolution - 1,
     * as defined by a hierarchical indexing system (Z3, Z7, ZORDER or QUADTREE).
     *
     * The indexing parent is the cell whose index is the input's index with
     * the last digit removed. It is defined by the index's digit structure,
     * not geometry, so it need not match the spatial parent returned by
     * {@link sequenceNumParent} (the coarser cell containing the input's
     * center).
     *
     * ```ts
     * dggs.setDggs({ ...dggs.dggs, aperture: 7 }, 5);
     * const parents = dggs.sequenceNumIndexParent([1000n], 5);
     * ```
     *
     * ::: info
     * Requires DGGRID v9 indexing systems: pure-aperture hexagon grids (Z7
     * for aperture 7, Z3 for aperture 3, ZORDER for aperture 3 or 4),
     * aperture 4 diamond grids (ZORDER) and aperture 4 triangle grids
     * (QUADTREE). Aperture sequences are not supported.
     * :::
     *
     * @param sequenceNum - Array of `BigInt` cell IDs whose indexing parents
     *   to find.
     * @param resolution - Resolution of the input IDs (must be > 0).
     *   Defaults to the instance's current {@link resolution}.
     * @param system - Indexing system to use. Defaults to the one matching
     *   the grid: Z7 for aperture 7, Z3 for aperture 3, ZORDER for aperture 4,
     *   QUADTREE for aperture 4 triangles.
     * @returns Array of `BigInt` parent cell IDs at resolution - 1, one per
     *   input cell, in the same order.
     * @throws If resolution is 0, or the system is not available for the grid.
     */
    sequenceNumIndexParent(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION,
        system?: IndexingSystem
    ): bigint[] {
        if (resolution <= 0) {
            throw new Error('Cannot get indexing parent at resolution 0 or below');
        }

        try {
            return this._module.SEQNUMS_index_parents(
                ...this._getParams(resolution),
                sequenceNum,
                system ?? ''
            );
        } catch (e) {
            throw new Error(this._exceptionMessage(e).toString(), { cause: e });
        }
    }

    /**
     * Returns the **indexing children** of each input cell at resolution + 1,
     * as defined by a hierarchical indexing system (Z3, Z7, ZORDER or QUADTREE).
     *
     * The indexing children are the cells whose indexes extend the input's
     * index by one digit: up to 7 per cell for Z7, 3 for Z3, 4 for ZORDER on
     * aperture 4 (fewer below a pentagon). Unlike
     * {@link sequenceNumChildren}, which returns every finer cell overlapping
     * the parent, these follow the index structure.
     *
     * ```ts
     * dggs.setDggs({ ...dggs.dggs, aperture: 7 }, 4);
     * const children = dggs.sequenceNumIndexChildren([100n], 4);
     * // children[0] — the Z7 children of cell 100 at resolution 5
     * ```
     *
     * @param sequenceNum - Array of `BigInt` cell IDs whose indexing
     *   children to find.
     * @param resolution - Resolution of the input IDs. Defaults to the
     *   instance's current {@link resolution}.
     * @param system - Indexing system to use. Defaults to the one matching
     *   the grid: Z7 for aperture 7, Z3 for aperture 3, ZORDER for aperture 4,
     *   QUADTREE for aperture 4 triangles.
     * @returns A 2-D array: `result[i]` holds the child IDs of
     *   `sequenceNum[i]` at resolution + 1.
     * @throws If the system is not available for the grid (see
     *   {@link IndexingSystem}).
     */
    sequenceNumIndexChildren(
        sequenceNum: bigint[],
        resolution: number = DEFAULT_RESOLUTION,
        system?: IndexingSystem
    ): bigint[][] {
        try {
            const resultArray = this._module.SEQNUMS_index_children(
                ...this._getParams(resolution),
                sequenceNum,
                system ?? ''
            );

            const result: bigint[][] = [];
            for (let i = 0; i < resultArray.length; i++) {
                const inner: bigint[] = [];
                for (let j = 0; j < resultArray[i].length; j++) {
                    inner.push(resultArray[i][j]);
                }
                result.push(inner);
            }
            return result;
        } catch (e) {
            throw new Error(this._exceptionMessage(e).toString(), { cause: e });
        }
    }

    // =========================================================================
    // Hierarchical Address Type Conversions
    // These methods convert between SEQNUM and hierarchical indexing systems
    // =========================================================================

    /**
     * Convert a SEQNUM cell ID to VERTEX2DD (icosahedral vertex) coordinates.
     *
     * VERTEX2DD addresses represent positions relative to the vertices and
     * triangular faces of the underlying icosahedron.
     *
     * ```ts
     * const vertex = dggs.sequenceNumToVertex2DD(100n, 5);
     * // vertex = { keep: true, vertNum: 1, triNum: 1, x: 0.0625, y: 0.054... }
     * ```
     *
     * @param sequenceNum - The cell sequence number to convert.
     * @param resolution - Resolution of the input cell. Defaults to the
     *   instance's current {@link resolution}.
     * @returns An object with `{keep, vertNum, triNum, x, y}` representing
     *   the vertex coordinate.
     */
    sequenceNumToVertex2DD(
        sequenceNum: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): Vertex2DDCoordinate {
        try {
            const result = this._module.SEQNUM_to_VERTEX2DD(
                ...this._getParams(resolution),
                sequenceNum
            );
            return result;
        } catch (e) {
            const message = this._exceptionMessage(e);
            console.error(message);
            throw new Error(message, { cause: e });
        }
    }

    /**
     * Convert VERTEX2DD (icosahedral vertex) coordinates to a SEQNUM cell ID.
     *
     * ```ts
     * const seqnum = dggs.vertex2DDToSequenceNum(true, 1, 1, 0.0625, 0.054, 5);
     * // seqnum = 100n
     * ```
     *
     * @param keep - Whether to keep this vertex.
     * @param vertNum - Vertex number (0-11 for icosahedron).
     * @param triNum - Triangle number on the icosahedron.
     * @param x - X coordinate within the triangle.
     * @param y - Y coordinate within the triangle.
     * @param resolution - Resolution at which to compute the cell ID. Defaults
     *   to the instance's current {@link resolution}.
     * @returns The sequence number (BigInt) of the cell containing this coordinate.
     */
    vertex2DDToSequenceNum(
        keep: boolean,
        vertNum: number,
        triNum: number,
        x: number,
        y: number,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        try {
            return this._module.VERTEX2DD_to_SEQNUM(
                ...this._getParams(resolution),
                keep,
                vertNum,
                triNum,
                x,
                y
            );
        } catch (e) {
            const message = this._exceptionMessage(e);
            console.error(message);
            throw new Error(message, { cause: e });
        }
    }

    /**
     * Convert a SEQNUM cell ID to ZORDER (Z-order curve) coordinate.
     *
     * ZORDER uses digit-interleaved coordinates to create a space-filling
     * curve index. This provides good spatial locality for range queries.
     *
     * **Compatibility:** ZORDER is available for **aperture 3 and 4**
     * hexagon grids and (since DGGRID 9.3) **aperture 4 diamond** grids. It
     * is **NOT supported** for aperture 7, triangle grids (use
     * {@link sequenceNumToQuadtree}) or aperture sequences.
     *
     * ```ts
     * // With aperture 4:
     * const zorder = dggs.sequenceNumToZOrder(100n, 5);
     * // zorder = 1168684103302643712n
     * ```
     *
     * @param sequenceNum - The cell sequence number to convert.
     * @param resolution - Resolution of the input cell. Defaults to the
     *   instance's current {@link resolution}.
     * @returns A BigInt representing the Z-order coordinate.
     * @throws If used with an incompatible aperture (7) or topology.
     */
    sequenceNumToZOrder(
        sequenceNum: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        const { aperture, apertureSequence } = this.dggs;

        // Check aperture compatibility
        if (aperture === 7 && !apertureSequence) {
            throw new Error(
                'ZORDER is not available for aperture 7. ' +
                'Use Z7 hierarchical indexing instead, or switch to aperture 3 or 4.'
            );
        }

        try {
            return this._u64(this._module.SEQNUM_to_ZORDER(
                ...this._getParams(resolution),
                sequenceNum
            ));
        } catch (e) {
            const errMsg = this._exceptionMessage(e).toString();
            if (errMsg.includes('aperture')) {
                throw new Error(
                    `ZORDER error: ${errMsg}. ZORDER requires aperture 3 or 4 (not 7).`,
                    { cause: e }
                );
            }
            console.error(errMsg);
            throw new Error(errMsg, { cause: e });
        }
    }

    /**
     * Convert a ZORDER (Z-order curve) coordinate to a SEQNUM cell ID.
     *
     * ```ts
     * const seqnum = dggs.zOrderToSequenceNum(1168684103302643712n, 5);
     * // seqnum = 100n
     * ```
     *
     * @param zorderValue - The Z-order coordinate value (BigInt).
     * @param resolution - Resolution at which to compute the cell ID. Defaults
     *   to the instance's current {@link resolution}.
     * @returns The sequence number (BigInt) corresponding to this Z-order value.
     * @throws If used with an incompatible aperture (7) or topology.
     */
    zOrderToSequenceNum(
        zorderValue: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        const { aperture, apertureSequence } = this.dggs;

        if (aperture === 7 && !apertureSequence) {
            throw new Error(
                'ZORDER is not available for aperture 7. ' +
                'Use Z7 hierarchical indexing instead, or switch to aperture 3 or 4.'
            );
        }

        try {
            return this._module.ZORDER_to_SEQNUM(
                ...this._getParams(resolution),
                zorderValue
            );
        } catch (e) {
            const errMsg = this._exceptionMessage(e).toString();
            if (errMsg.includes('aperture')) {
                throw new Error(
                    `ZORDER error: ${errMsg}. ZORDER requires aperture 3 or 4 (not 7).`,
                    { cause: e }
                );
            }
            console.error(errMsg);
            throw new Error(errMsg, { cause: e });
        }
    }

    /**
     * Convert a SEQNUM cell ID to Z3 (base-3 Central Place Indexing) coordinate.
     *
     * Z3 uses base-3 digit encoding optimized for aperture 3 hexagon grids.
     * Each parent cell contains exactly 3 children in the hierarchy.
     *
     * **Compatibility:** Z3 is **only available for aperture 3** hexagon grids.
     *
     * ```ts
     * // With aperture 3:
     * const z3 = dggs.sequenceNumToZ3(100n, 5);
     * // z3 = 1773292353277132799n
     * ```
     *
     * @param sequenceNum - The cell sequence number to convert.
     * @param resolution - Resolution of the input cell. Defaults to the
     *   instance's current {@link resolution}.
     * @returns A BigInt representing the Z3 coordinate (INT64 format).
     * @throws If used with an incompatible aperture (not 3) or topology.
     */
    sequenceNumToZ3(
        sequenceNum: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        const { aperture, topology, apertureSequence } = this.dggs;

        if ((aperture !== 3 || topology !== 'HEXAGON') && !apertureSequence) {
            throw new Error(
                'Z3 is only available for aperture 3 hexagon grids. ' +
                `Current configuration: aperture ${aperture}, topology ${topology}.`
            );
        }

        try {
            return this._u64(this._module.SEQNUM_to_Z3(
                ...this._getParams(resolution),
                sequenceNum
            ));
        } catch (e) {
            const errMsg = this._exceptionMessage(e).toString();
            if (errMsg.includes('aperture') || errMsg.includes('Z3')) {
                throw new Error(
                    `Z3 error: ${errMsg}. Z3 requires aperture 3 hexagon grids.`,
                    { cause: e }
                );
            }
            console.error(errMsg);
            throw new Error(errMsg, { cause: e });
        }
    }

    /**
     * Convert a Z3 (base-3 Central Place Indexing) coordinate to a SEQNUM cell ID.
     *
     * ```ts
     * const seqnum = dggs.z3ToSequenceNum(1773292353277132799n, 5);
     * // seqnum = 100n
     * ```
     *
     * @param z3Value - The Z3 coordinate value (BigInt, INT64 format).
     * @param resolution - Resolution at which to compute the cell ID. Defaults
     *   to the instance's current {@link resolution}.
     * @returns The sequence number (BigInt) corresponding to this Z3 value.
     * @throws If used with an incompatible aperture (not 3) or topology.
     */
    z3ToSequenceNum(
        z3Value: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        const { aperture, topology, apertureSequence } = this.dggs;

        if ((aperture !== 3 || topology !== 'HEXAGON') && !apertureSequence) {
            throw new Error(
                'Z3 is only available for aperture 3 hexagon grids. ' +
                `Current configuration: aperture ${aperture}, topology ${topology}.`
            );
        }

        try {
            return this._module.Z3_to_SEQNUM(
                ...this._getParams(resolution),
                z3Value
            );
        } catch (e) {
            const errMsg = this._exceptionMessage(e).toString();
            if (errMsg.includes('aperture') || errMsg.includes('Z3')) {
                throw new Error(
                    `Z3 error: ${errMsg}. Z3 requires aperture 3 hexagon grids.`,
                    { cause: e }
                );
            }
            console.error(errMsg);
            throw new Error(errMsg, { cause: e });
        }
    }

    /**
     * Convert a SEQNUM cell ID to Z7 (base-7 Central Place Indexing) coordinate.
     *
     * Z7 uses base-7 digit encoding with pure bitarithmetic operations,
     * optimized for aperture 7 hexagon grids. Each parent cell contains
     * exactly 7 children in the hierarchy.
     *
     * **Compatibility:** Z7 is **only available for aperture 7** hexagon grids.
     *
     * ```ts
     * // With aperture 7:
     * const z7 = dggs.sequenceNumToZ7(100n, 5);
     * // z7 = 1153167795211468799n (displayed as hex: 0x1000000000000fff)
     * ```
     *
     * @param sequenceNum - The cell sequence number to convert.
     * @param resolution - Resolution of the input cell. Defaults to the
     *   instance's current {@link resolution}.
     * @returns A BigInt representing the Z7 coordinate (INT64/hex format).
     * @throws If used with an incompatible aperture (not 7) or topology.
     */
    sequenceNumToZ7(
        sequenceNum: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        const { aperture, topology, apertureSequence } = this.dggs;

        if ((aperture !== 7 || topology !== 'HEXAGON') && !apertureSequence) {
            throw new Error(
                'Z7 is only available for aperture 7 hexagon grids. ' +
                `Current configuration: aperture ${aperture}, topology ${topology}.`
            );
        }

        try {
            return this._u64(this._module.SEQNUM_to_Z7(
                ...this._getParams(resolution),
                sequenceNum
            ));
        } catch (e) {
            const errMsg = this._exceptionMessage(e).toString();
            if (errMsg.includes('aperture') || errMsg.includes('Z7')) {
                throw new Error(
                    `Z7 error: ${errMsg}. Z7 requires aperture 7 hexagon grids.`,
                    { cause: e }
                );
            }
            console.error(errMsg);
            throw new Error(errMsg, { cause: e });
        }
    }

    /**
     * Convert a Z7 (base-7 Central Place Indexing) coordinate to a SEQNUM cell ID.
     *
     * ```ts
     * const seqnum = dggs.z7ToSequenceNum(1153167795211468799n, 5);
     * // seqnum = 100n
     * ```
     *
     * @param z7Value - The Z7 coordinate value (BigInt, INT64/hex format).
     * @param resolution - Resolution at which to compute the cell ID. Defaults
     *   to the instance's current {@link resolution}.
     * @returns The sequence number (BigInt) corresponding to this Z7 value.
     * @throws If used with an incompatible aperture (not 7) or topology.
     */
    z7ToSequenceNum(
        z7Value: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        const { aperture, topology, apertureSequence } = this.dggs;

        if ((aperture !== 7 || topology !== 'HEXAGON') && !apertureSequence) {
            throw new Error(
                'Z7 is only available for aperture 7 hexagon grids. ' +
                `Current configuration: aperture ${aperture}, topology ${topology}.`
            );
        }

        try {
            return this._module.Z7_to_SEQNUM(
                ...this._getParams(resolution),
                z7Value
            );
        } catch (e) {
            const errMsg = this._exceptionMessage(e).toString();
            if (errMsg.includes('aperture') || errMsg.includes('Z7')) {
                throw new Error(
                    `Z7 error: ${errMsg}. Z7 requires aperture 7 hexagon grids.`,
                    { cause: e }
                );
            }
            console.error(errMsg);
            throw new Error(errMsg, { cause: e });
        }
    }

    /**
     * Converts a SEQNUM cell ID to a QUADTREE index (DGGRID 9.3).
     *
     * QUADTREE indexes pure aperture 4 **triangle** grids: a root for each
     * of the 20 icosahedron-face triangles, then one 2-bit digit per
     * resolution (0 = center child, 1–3 = corner children). Packed INT64:
     * root in bits 63..59, digits in bits 58..1, coarsest first.
     *
     * ```ts
     * dggs.setDggs(dggsPreset('ISEA4TSQ'), 5);
     * const q = dggs.sequenceNumToQuadtree(100n, 5);
     * ```
     *
     * @param sequenceNum - The cell sequence number to convert.
     * @param resolution - Resolution of the input cell (0–29). Defaults to
     *   the instance's current {@link resolution}.
     * @returns The QUADTREE index as a BigInt.
     * @throws If the grid is not a pure aperture 4 triangle grid.
     */
    sequenceNumToQuadtree(
        sequenceNum: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        this._assertQuadtree();
        try {
            return this._u64(this._module.SEQNUM_to_QUADTREE(
                ...this._getParams(resolution),
                sequenceNum
            ));
        } catch (e) {
            throw new Error(this._exceptionMessage(e).toString(), { cause: e });
        }
    }

    /**
     * Converts a QUADTREE index (DGGRID 9.3) to a SEQNUM cell ID. See
     * {@link sequenceNumToQuadtree}.
     *
     * @param quadtreeValue - The QUADTREE index (BigInt).
     * @param resolution - Resolution of the index (0–29). Defaults to the
     *   instance's current {@link resolution}.
     * @returns The sequence number of the cell.
     * @throws If the grid is not a pure aperture 4 triangle grid.
     */
    quadtreeToSequenceNum(
        quadtreeValue: bigint,
        resolution: number = DEFAULT_RESOLUTION
    ): bigint {
        this._assertQuadtree();
        try {
            return this._module.QUADTREE_to_SEQNUM(
                ...this._getParams(resolution),
                quadtreeValue
            );
        } catch (e) {
            throw new Error(this._exceptionMessage(e).toString(), { cause: e });
        }
    }

    /** @internal */
    private _assertQuadtree(): void {
        const { aperture, topology, apertureSequence } = this.dggs;
        if (aperture !== 4 || topology !== Topology.TRIANGLE || apertureSequence) {
            throw new Error(
                'QUADTREE is only available for pure aperture 4 triangle grids. ' +
                `Current configuration: aperture ${aperture}, topology ${topology}.`
            );
        }
    }

    // =========================================================================
    // Index digit manipulation
    // Pure bitwise operations on Z7, Z3, and ZORDER packed indices.
    // These match DGGRID's internal macros (Z7_GET_INDEX_DIGIT, etc.)
    // and do NOT require WASM calls.
    // =========================================================================

    // --- Z7 constants (3 bits per digit, max 20 resolutions) ---
    /** @internal */ static readonly Z7_MAX_RES = 20;
    /** @internal */ static readonly Z7_BITS_PER_DIGIT = 3n;
    /** @internal */ static readonly Z7_DIGIT_MASK = 7n;
    /** @internal */ static readonly Z7_QUAD_OFFSET = 60n;
    /** @internal */ static readonly Z7_QUAD_MASK = 0xF000000000000000n;

    // --- Z3 constants (2 bits per digit, max 30 resolutions) ---
    /** @internal */ static readonly Z3_MAX_RES = 30;
    /** @internal */ static readonly Z3_BITS_PER_DIGIT = 2n;
    /** @internal */ static readonly Z3_DIGIT_MASK = 3n;
    /** @internal */ static readonly Z3_QUAD_OFFSET = 60n;
    /** @internal */ static readonly Z3_QUAD_MASK = 0xF000000000000000n;

    // --- ZORDER constants (2 bits per digit, max 30 resolutions) ---
    /** @internal */ static readonly ZORDER_MAX_RES = 30;
    /** @internal */ static readonly ZORDER_BITS_PER_DIGIT = 2n;
    /** @internal */ static readonly ZORDER_DIGIT_MASK = 3n;
    /** @internal */ static readonly ZORDER_QUAD_OFFSET = 60n;
    /** @internal */ static readonly ZORDER_QUAD_MASK = 0xF000000000000000n;

    /**
     * Get the quad (icosahedron face) number from a Z7 index.
     *
     * The quad occupies bits 63–60 of the 64-bit packed value.
     *
     * ```ts
     * const quad = dggs.z7GetQuad(z7Value); // 0–11
     * ```
     *
     * @param z7Value - A Z7 packed index (BigInt).
     * @returns The quad number (0–11).
     */
    z7GetQuad(z7Value: bigint): number {
        return Number((z7Value & Webdggrid.Z7_QUAD_MASK) >> Webdggrid.Z7_QUAD_OFFSET);
    }

    /**
     * Get the digit at a specific resolution level from a Z7 index.
     *
     * Each digit is 3 bits wide and occupies a fixed position in the 64-bit value.
     * Valid digits are 0–6; the value 7 is the invalid/padding marker.
     *
     * ```ts
     * const digit = dggs.z7GetDigit(z7Value, 3); // 0–6 (or 7 = invalid)
     * ```
     *
     * @param z7Value - A Z7 packed index (BigInt).
     * @param res - Resolution level (1-based, 1 to 20).
     * @returns The digit value (0–7).
     */
    z7GetDigit(z7Value: bigint, res: number): number {
        const shift = BigInt(Webdggrid.Z7_MAX_RES - res) * Webdggrid.Z7_BITS_PER_DIGIT;
        return Number((z7Value >> shift) & Webdggrid.Z7_DIGIT_MASK);
    }

    /**
     * Set the digit at a specific resolution level in a Z7 index.
     *
     * Returns a new Z7 value with the digit at position `res` replaced.
     *
     * ```ts
     * const child = dggs.z7SetDigit(z7Value, 6, 3); // set res-6 digit to 3
     * ```
     *
     * @param z7Value - A Z7 packed index (BigInt).
     * @param res - Resolution level (1-based, 1 to 20).
     * @param digit - The digit value to set (0–6, or 7 for invalid).
     * @returns A new Z7 value with the digit replaced.
     */
    z7SetDigit(z7Value: bigint, res: number, digit: number): bigint {
        const shift = BigInt(Webdggrid.Z7_MAX_RES - res) * Webdggrid.Z7_BITS_PER_DIGIT;
        return (z7Value & ~(Webdggrid.Z7_DIGIT_MASK << shift)) | (BigInt(digit) << shift);
    }

    /**
     * Extract all digits from a Z7 index up to a given resolution.
     *
     * ```ts
     * const { quad, digits } = dggs.z7ExtractDigits(z7Value, 5);
     * // quad: 1, digits: [2, 0, 3, 4, 1]
     * ```
     *
     * @param z7Value - A Z7 packed index (BigInt).
     * @param resolution - Number of digits to extract (1-based).
     * @returns Object with `quad` (number) and `digits` (number array).
     */
    z7ExtractDigits(z7Value: bigint, resolution: number): { quad: number; digits: number[] } {
        const quad = this.z7GetQuad(z7Value);
        const digits: number[] = [];
        for (let r = 1; r <= resolution; r++) {
            digits.push(this.z7GetDigit(z7Value, r));
        }
        return { quad, digits };
    }

    /**
     * Get the quad (icosahedron face) number from a Z3 index.
     *
     * ```ts
     * const quad = dggs.z3GetQuad(z3Value); // 0–11
     * ```
     *
     * @param z3Value - A Z3 packed index (BigInt).
     * @returns The quad number (0–11).
     */
    z3GetQuad(z3Value: bigint): number {
        return Number((z3Value & Webdggrid.Z3_QUAD_MASK) >> Webdggrid.Z3_QUAD_OFFSET);
    }

    /**
     * Get the digit at a specific resolution level from a Z3 index.
     *
     * Each digit is 2 bits wide. Valid digits are 0–2; the value 3 is the
     * invalid/padding marker.
     *
     * ```ts
     * const digit = dggs.z3GetDigit(z3Value, 3); // 0–2 (or 3 = invalid)
     * ```
     *
     * @param z3Value - A Z3 packed index (BigInt).
     * @param res - Resolution level (1-based, 1 to 30).
     * @returns The digit value (0–3).
     */
    z3GetDigit(z3Value: bigint, res: number): number {
        const shift = BigInt(Webdggrid.Z3_MAX_RES - res) * Webdggrid.Z3_BITS_PER_DIGIT;
        return Number((z3Value >> shift) & Webdggrid.Z3_DIGIT_MASK);
    }

    /**
     * Set the digit at a specific resolution level in a Z3 index.
     *
     * ```ts
     * const child = dggs.z3SetDigit(z3Value, 6, 1); // set res-6 digit to 1
     * ```
     *
     * @param z3Value - A Z3 packed index (BigInt).
     * @param res - Resolution level (1-based, 1 to 30).
     * @param digit - The digit value to set (0–2, or 3 for invalid).
     * @returns A new Z3 value with the digit replaced.
     */
    z3SetDigit(z3Value: bigint, res: number, digit: number): bigint {
        const shift = BigInt(Webdggrid.Z3_MAX_RES - res) * Webdggrid.Z3_BITS_PER_DIGIT;
        return (z3Value & ~(Webdggrid.Z3_DIGIT_MASK << shift)) | (BigInt(digit) << shift);
    }

    /**
     * Extract all digits from a Z3 index up to a given resolution.
     *
     * ```ts
     * const { quad, digits } = dggs.z3ExtractDigits(z3Value, 5);
     * // quad: 1, digits: [1, 0, 2, 1, 0]
     * ```
     *
     * @param z3Value - A Z3 packed index (BigInt).
     * @param resolution - Number of digits to extract (1-based).
     * @returns Object with `quad` (number) and `digits` (number array).
     */
    z3ExtractDigits(z3Value: bigint, resolution: number): { quad: number; digits: number[] } {
        const quad = this.z3GetQuad(z3Value);
        const digits: number[] = [];
        for (let r = 1; r <= resolution; r++) {
            digits.push(this.z3GetDigit(z3Value, r));
        }
        return { quad, digits };
    }

    /**
     * Get the quad (icosahedron face) number from a ZORDER index.
     *
     * ```ts
     * const quad = dggs.zOrderGetQuad(zorderValue); // 0–11
     * ```
     *
     * @param zorderValue - A ZORDER packed index (BigInt).
     * @returns The quad number (0–11).
     */
    zOrderGetQuad(zorderValue: bigint): number {
        return Number((zorderValue & Webdggrid.ZORDER_QUAD_MASK) >> Webdggrid.ZORDER_QUAD_OFFSET);
    }

    /**
     * Get the digit at a specific resolution level from a ZORDER index.
     *
     * Each digit is 2 bits wide (values 0–3).
     *
     * ```ts
     * const digit = dggs.zOrderGetDigit(zorderValue, 3); // 0–3
     * ```
     *
     * @param zorderValue - A ZORDER packed index (BigInt).
     * @param res - Resolution level (1-based, 1 to 30).
     * @returns The digit value (0–3).
     */
    zOrderGetDigit(zorderValue: bigint, res: number): number {
        const shift = BigInt(Webdggrid.ZORDER_MAX_RES - res) * Webdggrid.ZORDER_BITS_PER_DIGIT;
        return Number((zorderValue >> shift) & Webdggrid.ZORDER_DIGIT_MASK);
    }

    /**
     * Set the digit at a specific resolution level in a ZORDER index.
     *
     * ```ts
     * const modified = dggs.zOrderSetDigit(zorderValue, 3, 2);
     * ```
     *
     * @param zorderValue - A ZORDER packed index (BigInt).
     * @param res - Resolution level (1-based, 1 to 30).
     * @param digit - The digit value to set (0–3).
     * @returns A new ZORDER value with the digit replaced.
     */
    zOrderSetDigit(zorderValue: bigint, res: number, digit: number): bigint {
        const shift = BigInt(Webdggrid.ZORDER_MAX_RES - res) * Webdggrid.ZORDER_BITS_PER_DIGIT;
        return (zorderValue & ~(Webdggrid.ZORDER_DIGIT_MASK << shift)) | (BigInt(digit) << shift);
    }

    /**
     * Extract all digits from a ZORDER index up to a given resolution.
     *
     * ```ts
     * const { quad, digits } = dggs.zOrderExtractDigits(zorderValue, 5);
     * // quad: 1, digits: [2, 0, 3, 1, 0]
     * ```
     *
     * @param zorderValue - A ZORDER packed index (BigInt).
     * @param resolution - Number of digits to extract (1-based).
     * @returns Object with `quad` (number) and `digits` (number array).
     */
    zOrderExtractDigits(zorderValue: bigint, resolution: number): { quad: number; digits: number[] } {
        const quad = this.zOrderGetQuad(zorderValue);
        const digits: number[] = [];
        for (let r = 1; r <= resolution; r++) {
            digits.push(this.zOrderGetDigit(zorderValue, r));
        }
        return { quad, digits };
    }

    // =========================================================================
    // Low-level coordinate transformation methods
    // These methods expose all DGGRID coordinate systems beyond GEO/SEQNUM
    // =========================================================================

    /**
     * Helper to build the DGGS parameter array for WASM calls.
     * @private
     */
    private _getParams(resolution: number = DEFAULT_RESOLUTION): any[] {
        const {
            poleCoordinates: { lat, lng },
            azimuth,
            topology,
            projection,
            aperture,
            apertureSequence,
            datum,
            sphereRadiusKm,
        } = this.dggs;

        return [
            lng,
            lat,
            azimuth,
            aperture,
            resolution,
            topology,
            projection,
            !!apertureSequence,
            apertureSequence || '',
            datum ?? Datum.AUTHALIC_SPHERE,
            sphereRadiusKm ?? 0,
        ];
    }

    // -------------------------------------------------------------------------
    // GEO transformations (beyond the high-level methods above)
    // -------------------------------------------------------------------------

    /**
     * Converts geographic coordinates to PLANE coordinates.
     * 
     * @param coordinates - Array of `[lng, lat]` pairs
     * @param resolution - Resolution level
     * @returns Array of `{x, y}` plane coordinates
     */
    geoToPlane(coordinates: number[][], resolution: number = DEFAULT_RESOLUTION): Array<{ x: number, y: number }> {
        const xCoords = coordinates.map(c => c[0]);
        const yCoords = coordinates.map(c => c[1]);

        const result = this._module.GEO_to_PLANE(...this._getParams(resolution), xCoords, yCoords);

        const size = result.length / 2;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({ x: result[i], y: result[i + size] });
        }
        return output;
    }

    /**
     * Converts geographic coordinates to PROJTRI coordinates.
     * 
     * @param coordinates - Array of `[lng, lat]` pairs
     * @param resolution - Resolution level
     * @returns Array of `{tnum, x, y}` projection triangle coordinates
     */
    geoToProjtri(coordinates: number[][], resolution: number = DEFAULT_RESOLUTION): Array<{ tnum: number, x: number, y: number }> {
        const xCoords = coordinates.map(c => c[0]);
        const yCoords = coordinates.map(c => c[1]);

        const result = this._module.GEO_to_PROJTRI(...this._getParams(resolution), xCoords, yCoords);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                tnum: result[i],
                x: result[i + size],
                y: result[i + 2 * size]
            });
        }
        return output;
    }

    /**
     * Converts geographic coordinates to Q2DD coordinates.
     * 
     * @param coordinates - Array of `[lng, lat]` pairs
     * @param resolution - Resolution level
     * @returns Array of `{quad, x, y}` quad 2D double coordinates
     */
    geoToQ2dd(coordinates: number[][], resolution: number = DEFAULT_RESOLUTION): Array<{ quad: number, x: number, y: number }> {
        const xCoords = coordinates.map(c => c[0]);
        const yCoords = coordinates.map(c => c[1]);

        const result = this._module.GEO_to_Q2DD(...this._getParams(resolution), xCoords, yCoords);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                quad: result[i],
                x: result[i + size],
                y: result[i + 2 * size]
            });
        }
        return output;
    }

    /**
     * Converts geographic coordinates to Q2DI coordinates.
     * 
     * @param coordinates - Array of `[lng, lat]` pairs
     * @param resolution - Resolution level
     * @returns Array of `{quad, i, j}` quad 2D integer coordinates
     */
    geoToQ2di(coordinates: number[][], resolution: number = DEFAULT_RESOLUTION): Array<{ quad: number, i: bigint, j: bigint }> {
        const xCoords = coordinates.map(c => c[0]);
        const yCoords = coordinates.map(c => c[1]);

        const result = this._module.GEO_to_Q2DI(...this._getParams(resolution), xCoords, yCoords);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                quad: result[i],
                i: BigInt(result[i + size]),
                j: BigInt(result[i + 2 * size])
            });
        }
        return output;
    }

    // -------------------------------------------------------------------------
    // SEQNUM transformations (beyond the high-level methods above)
    // -------------------------------------------------------------------------

    /**
     * Converts sequence numbers to PLANE coordinates.
     * 
     * @param sequenceNum - Array of cell IDs
     * @param resolution - Resolution level
     * @returns Array of `{x, y}` plane coordinates
     */
    sequenceNumToPlane(sequenceNum: bigint[], resolution: number = DEFAULT_RESOLUTION): Array<{ x: number, y: number }> {
        const result = this._module.SEQNUM_to_PLANE(...this._getParams(resolution), sequenceNum);

        const size = result.length / 2;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({ x: result[i], y: result[i + size] });
        }
        return output;
    }

    /**
     * Converts sequence numbers to PROJTRI coordinates.
     * 
     * @param sequenceNum - Array of cell IDs
     * @param resolution - Resolution level
     * @returns Array of `{tnum, x, y}` projection triangle coordinates
     */
    sequenceNumToProjtri(sequenceNum: bigint[], resolution: number = DEFAULT_RESOLUTION): Array<{ tnum: number, x: number, y: number }> {
        const result = this._module.SEQNUM_to_PROJTRI(...this._getParams(resolution), sequenceNum);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                tnum: result[i],
                x: result[i + size],
                y: result[i + 2 * size]
            });
        }
        return output;
    }

    /**
     * Converts sequence numbers to Q2DD coordinates.
     * 
     * @param sequenceNum - Array of cell IDs
     * @param resolution - Resolution level
     * @returns Array of `{quad, x, y}` quad 2D double coordinates
     */
    sequenceNumToQ2dd(sequenceNum: bigint[], resolution: number = DEFAULT_RESOLUTION): Array<{ quad: number, x: number, y: number }> {
        const result = this._module.SEQNUM_to_Q2DD(...this._getParams(resolution), sequenceNum);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                quad: result[i],
                x: result[i + size],
                y: result[i + 2 * size]
            });
        }
        return output;
    }

    /**
     * Converts sequence numbers to Q2DI coordinates.
     * 
     * @param sequenceNum - Array of cell IDs
     * @param resolution - Resolution level
     * @returns Array of `{quad, i, j}` quad 2D integer coordinates
     */
    sequenceNumToQ2di(sequenceNum: bigint[], resolution: number = DEFAULT_RESOLUTION): Array<{ quad: number, i: bigint, j: bigint }> {
        const result = this._module.SEQNUM_to_Q2DI(...this._getParams(resolution), sequenceNum);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                quad: result[i],
                i: BigInt(result[i + size]),
                j: BigInt(result[i + 2 * size])
            });
        }
        return output;
    }

    // -------------------------------------------------------------------------
    // Q2DI transformations
    // -------------------------------------------------------------------------

    /**
     * Converts Q2DI coordinates to geographic coordinates.
     * 
     * @param coords - Array of `{quad, i, j}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `[lng, lat]` positions
     */
    q2diToGeo(coords: Array<{ quad: number, i: bigint, j: bigint }>, resolution: number = DEFAULT_RESOLUTION): Position[] {
        const quads = coords.map(c => c.quad);
        const is = coords.map(c => Number(c.i));
        const js = coords.map(c => Number(c.j));

        const result = this._module.Q2DI_to_GEO(...this._getParams(resolution), quads, is, js);

        const size = result.length / 2;
        const output: Position[] = [];
        for (let i = 0; i < size; i++) {
            output.push([result[i], result[i + size]]);
        }
        return output;
    }

    /**
     * Converts Q2DI coordinates to sequence numbers.
     * 
     * @param coords - Array of `{quad, i, j}` coordinates
     * @param resolution - Resolution level
     * @returns Array of cell IDs
     */
    q2diToSequenceNum(coords: Array<{ quad: number, i: bigint, j: bigint }>, resolution: number = DEFAULT_RESOLUTION): bigint[] {
        const quads = coords.map(c => c.quad);
        const is = coords.map(c => Number(c.i));
        const js = coords.map(c => Number(c.j));

        return this._module.Q2DI_to_SEQNUM(...this._getParams(resolution), quads, is, js);
    }

    /**
     * Converts Q2DI coordinates to PLANE coordinates.
     * 
     * @param coords - Array of `{quad, i, j}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{x, y}` plane coordinates
     */
    q2diToPlane(coords: Array<{ quad: number, i: bigint, j: bigint }>, resolution: number = DEFAULT_RESOLUTION): Array<{ x: number, y: number }> {
        const quads = coords.map(c => c.quad);
        const is = coords.map(c => Number(c.i));
        const js = coords.map(c => Number(c.j));

        const result = this._module.Q2DI_to_PLANE(...this._getParams(resolution), quads, is, js);

        const size = result.length / 2;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({ x: result[i], y: result[i + size] });
        }
        return output;
    }

    /**
     * Converts Q2DI coordinates to PROJTRI coordinates.
     * 
     * @param coords - Array of `{quad, i, j}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{tnum, x, y}` projection triangle coordinates
     */
    q2diToProjtri(coords: Array<{ quad: number, i: bigint, j: bigint }>, resolution: number = DEFAULT_RESOLUTION): Array<{ tnum: number, x: number, y: number }> {
        const quads = coords.map(c => c.quad);
        const is = coords.map(c => Number(c.i));
        const js = coords.map(c => Number(c.j));

        const result = this._module.Q2DI_to_PROJTRI(...this._getParams(resolution), quads, is, js);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                tnum: result[i],
                x: result[i + size],
                y: result[i + 2 * size]
            });
        }
        return output;
    }

    /**
     * Converts Q2DI coordinates to Q2DD coordinates.
     * 
     * @param coords - Array of `{quad, i, j}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{quad, x, y}` quad 2D double coordinates
     */
    q2diToQ2dd(coords: Array<{ quad: number, i: bigint, j: bigint }>, resolution: number = DEFAULT_RESOLUTION): Array<{ quad: number, x: number, y: number }> {
        const quads = coords.map(c => c.quad);
        const is = coords.map(c => Number(c.i));
        const js = coords.map(c => Number(c.j));

        const result = this._module.Q2DI_to_Q2DD(...this._getParams(resolution), quads, is, js);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                quad: result[i],
                x: result[i + size],
                y: result[i + 2 * size]
            });
        }
        return output;
    }

    // -------------------------------------------------------------------------
    // Q2DD transformations
    // -------------------------------------------------------------------------

    /**
     * Converts Q2DD coordinates to geographic coordinates.
     * 
     * @param coords - Array of `{quad, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `[lng, lat]` positions
     */
    q2ddToGeo(coords: Array<{ quad: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): Position[] {
        const quads = coords.map(c => c.quad);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        const result = this._module.Q2DD_to_GEO(...this._getParams(resolution), quads, xs, ys);

        const size = result.length / 2;
        const output: Position[] = [];
        for (let i = 0; i < size; i++) {
            output.push([result[i], result[i + size]]);
        }
        return output;
    }

    /**
     * Converts Q2DD coordinates to sequence numbers.
     * 
     * @param coords - Array of `{quad, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of cell IDs
     */
    q2ddToSequenceNum(coords: Array<{ quad: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): bigint[] {
        const quads = coords.map(c => c.quad);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        return this._module.Q2DD_to_SEQNUM(...this._getParams(resolution), quads, xs, ys);
    }

    /**
     * Converts Q2DD coordinates to PLANE coordinates.
     * 
     * @param coords - Array of `{quad, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{x, y}` plane coordinates
     */
    q2ddToPlane(coords: Array<{ quad: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): Array<{ x: number, y: number }> {
        const quads = coords.map(c => c.quad);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        const result = this._module.Q2DD_to_PLANE(...this._getParams(resolution), quads, xs, ys);

        const size = result.length / 2;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({ x: result[i], y: result[i + size] });
        }
        return output;
    }

    /**
     * Converts Q2DD coordinates to PROJTRI coordinates.
     * 
     * @param coords - Array of `{quad, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{tnum, x, y}` projection triangle coordinates
     */
    q2ddToProjtri(coords: Array<{ quad: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): Array<{ tnum: number, x: number, y: number }> {
        const quads = coords.map(c => c.quad);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        const result = this._module.Q2DD_to_PROJTRI(...this._getParams(resolution), quads, xs, ys);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                tnum: result[i],
                x: result[i + size],
                y: result[i + 2 * size]
            });
        }
        return output;
    }

    /**
     * Converts Q2DD coordinates to Q2DI coordinates.
     * 
     * @param coords - Array of `{quad, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{quad, i, j}` quad 2D integer coordinates
     */
    q2ddToQ2di(coords: Array<{ quad: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): Array<{ quad: number, i: bigint, j: bigint }> {
        const quads = coords.map(c => c.quad);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        const result = this._module.Q2DD_to_Q2DI(...this._getParams(resolution), quads, xs, ys);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                quad: result[i],
                i: BigInt(result[i + size]),
                j: BigInt(result[i + 2 * size])
            });
        }
        return output;
    }

    // -------------------------------------------------------------------------
    // PROJTRI transformations
    // -------------------------------------------------------------------------

    /**
     * Converts PROJTRI coordinates to geographic coordinates.
     * 
     * @param coords - Array of `{tnum, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `[lng, lat]` positions
     */
    projtriToGeo(coords: Array<{ tnum: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): Position[] {
        const tnums = coords.map(c => c.tnum);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        const result = this._module.PROJTRI_to_GEO(...this._getParams(resolution), tnums, xs, ys);

        const size = result.length / 2;
        const output: Position[] = [];
        for (let i = 0; i < size; i++) {
            output.push([result[i], result[i + size]]);
        }
        return output;
    }

    /**
     * Converts PROJTRI coordinates to sequence numbers.
     * 
     * @param coords - Array of `{tnum, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of cell IDs
     */
    projtriToSequenceNum(coords: Array<{ tnum: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): bigint[] {
        const tnums = coords.map(c => c.tnum);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        return this._module.PROJTRI_to_SEQNUM(...this._getParams(resolution), tnums, xs, ys);
    }

    /**
     * Converts PROJTRI coordinates to PLANE coordinates.
     * 
     * @param coords - Array of `{tnum, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{x, y}` plane coordinates
     */
    projtriToPlane(coords: Array<{ tnum: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): Array<{ x: number, y: number }> {
        const tnums = coords.map(c => c.tnum);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        const result = this._module.PROJTRI_to_PLANE(...this._getParams(resolution), tnums, xs, ys);

        const size = result.length / 2;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({ x: result[i], y: result[i + size] });
        }
        return output;
    }

    /**
     * Converts PROJTRI coordinates to Q2DD coordinates.
     * 
     * @param coords - Array of `{tnum, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{quad, x, y}` quad 2D double coordinates
     */
    projtriToQ2dd(coords: Array<{ tnum: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): Array<{ quad: number, x: number, y: number }> {
        const tnums = coords.map(c => c.tnum);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        const result = this._module.PROJTRI_to_Q2DD(...this._getParams(resolution), tnums, xs, ys);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                quad: result[i],
                x: result[i + size],
                y: result[i + 2 * size]
            });
        }
        return output;
    }

    /**
     * Converts PROJTRI coordinates to Q2DI coordinates.
     * 
     * @param coords - Array of `{tnum, x, y}` coordinates
     * @param resolution - Resolution level
     * @returns Array of `{quad, i, j}` quad 2D integer coordinates
     */
    projtriToQ2di(coords: Array<{ tnum: number, x: number, y: number }>, resolution: number = DEFAULT_RESOLUTION): Array<{ quad: number, i: bigint, j: bigint }> {
        const tnums = coords.map(c => c.tnum);
        const xs = coords.map(c => c.x);
        const ys = coords.map(c => c.y);

        const result = this._module.PROJTRI_to_Q2DI(...this._getParams(resolution), tnums, xs, ys);

        const size = result.length / 3;
        const output: any[] = [];
        for (let i = 0; i < size; i++) {
            output.push({
                quad: result[i],
                i: BigInt(result[i + size]),
                j: BigInt(result[i + 2 * size])
            });
        }
        return output;
    }

    // -------------------------------------------------------------------------
    // PLANE transformations
    // Note: PLANE is an output-only coordinate system in DGGRID.
    // There are no PLANE_to_* transformations available.
    // Use other coordinate systems (GEO, SEQNUM, Q2DI, Q2DD, PROJTRI) as input.
    // -------------------------------------------------------------------------

    // =========================================================================
    // IGEO7 / Z7 — hexagonal hierarchical index (packed UBIGINT)
    //
    // Wraps the upstream Z7 C++ core library (from allixender/igeo7_duckdb).
    // These are **stateless** bit-level operations on a packed 64-bit index —
    // they do **not** use the active DGGS configuration and can be called
    // without first invoking {@link setDggs}.
    //
    // Index layout (MSB → LSB):
    //   [63:60]  base cell  (0-11)
    //   [59:57]  digit  1   (0-6; 7 = padding / unused slot)
    //   [56:54]  digit  2
    //   ...
    //   [ 2: 0]  digit 20
    //
    // The "compact string" form from {@link igeo7ToString} is a 2-digit
    // zero-padded base cell followed by the non-padding digit characters —
    // e.g. `'0800432'` (base 08, digits 0,0,4,3,2, resolution 5).
    //
    // The invalid sentinel is `UINT64_MAX` (`0xFFFFFFFFFFFFFFFFn`), returned
    // by {@link igeo7Neighbours} for pentagon-excluded directions and by
    // {@link igeo7Neighbour} for out-of-range direction arguments.
    // =========================================================================

    /**
     * Normalize a 64-bit integer (possibly returned as signed BigInt by the
     * WASM boundary when bit 63 is set) to its canonical unsigned form.
     * @internal
     */
    private _u64(x: bigint): bigint {
        return BigInt.asUintN(64, x);
    }

    /**
     * Message of an error thrown by the WASM module. C++ exceptions reach JS
     * as an object holding the exception pointer (`excPtr`, with
     * `-fexceptions`) or, in older builds, as the bare pointer.
     * @internal
     */
    private _exceptionMessage(e: unknown): string {
        const ptr = typeof e === 'number' ? e : (e as { excPtr?: number } | null)?.excPtr;
        if (typeof ptr === 'number') {
            return this._module.getExceptionMessage(ptr);
        }
        return e instanceof Error ? e.message : String(e);
    }

    /**
     * Parse a Z7 compact string into a packed 64-bit index.
     *
     * ```ts
     * const idx = dggs.igeo7FromString('0800432');
     * // idx is a BigInt packed index for base=8, digits=[0,0,4,3,2], res=5
     * ```
     *
     * @param s - Compact Z7 string (2-digit base + digit characters).
     * @returns Packed index as BigInt (unsigned).
     */
    igeo7FromString(s: string): bigint {
        return this._u64(this._module.igeo7_from_string(s));
    }

    /**
     * Render a packed Z7 index as its compact string form.
     *
     * Stops at the first padding digit (value 7), producing a string whose
     * length reflects the cell's resolution (`2 + resolution` characters).
     *
     * ```ts
     * dggs.igeo7ToString(dggs.igeo7FromString('0800432')); // '0800432'
     * ```
     *
     * @param index - Packed Z7 index.
     * @returns Compact Z7 string.
     */
    igeo7ToString(index: bigint): string {
        return this._module.igeo7_to_string(index);
    }

    /**
     * Pack a base cell and exactly 20 digit slots into a 64-bit Z7 index.
     *
     * Use digit value `7` for every slot beyond the desired resolution.
     * Field values are masked internally — no range-check is required.
     *
     * ```ts
     * // Reconstruct '0800432' — base=8, resolution=5
     * const idx = dggs.igeo7Encode(
     *   8, [0,0,4,3,2, 7,7,7,7,7, 7,7,7,7,7, 7,7,7,7,7]
     * );
     * // idx === dggs.igeo7FromString('0800432')
     * ```
     *
     * @param base - Base cell (0-11).
     * @param digits - Exactly 20 digit values (0-7 each).
     * @returns Packed Z7 index as BigInt.
     * @throws If `digits.length !== 20`.
     */
    igeo7Encode(base: number, digits: number[]): bigint {
        if (digits.length !== 20) {
            throw new Error(`igeo7Encode requires exactly 20 digits, got ${digits.length}`);
        }
        return this._u64(this._module.igeo7_encode(
            base,
            digits[0], digits[1], digits[2], digits[3], digits[4],
            digits[5], digits[6], digits[7], digits[8], digits[9],
            digits[10], digits[11], digits[12], digits[13], digits[14],
            digits[15], digits[16], digits[17], digits[18], digits[19]
        ));
    }

    /**
     * Extract the resolution (0-20) of a packed Z7 index.
     *
     * @param index - Packed Z7 index.
     * @returns Resolution level.
     */
    igeo7GetResolution(index: bigint): number {
        return this._module.igeo7_get_resolution(index);
    }

    /**
     * Extract the base cell (0-11) of a packed Z7 index.
     *
     * @param index - Packed Z7 index.
     * @returns Base cell ID.
     */
    igeo7GetBaseCell(index: bigint): number {
        return this._module.igeo7_get_base_cell(index);
    }

    /**
     * Extract the `i`-th digit (1-20) of a packed Z7 index.
     * Positions outside `[1, 20]` return `7` (matches DuckDB extension).
     *
     * @param index - Packed Z7 index.
     * @param position - Digit position, 1-based.
     * @returns Digit value (0-7).
     */
    igeo7GetDigit(index: bigint, position: number): number {
        return this._module.igeo7_get_digit(index, position);
    }

    /**
     * Parent of a Z7 cell — one hierarchy level up.
     *
     * At resolution 0 the cell is its own parent (the result has resolution 0
     * and the same base cell).
     *
     * ```ts
     * const child = dggs.igeo7FromString('0800432');
     * dggs.igeo7ToString(dggs.igeo7Parent(child)); // '080043'
     * ```
     *
     * @param index - Packed Z7 index.
     * @returns Parent index as BigInt.
     */
    igeo7Parent(index: bigint): bigint {
        return this._u64(this._module.igeo7_parent(index));
    }

    /**
     * Ancestor of a Z7 cell at a specific resolution.
     *
     * Keeps digits `1..resolution` and fills the remainder with padding
     * (`7`). The argument is clamped to `[0, 20]`.
     *
     * ```ts
     * const cell = dggs.igeo7FromString('0800432');
     * dggs.igeo7ToString(dggs.igeo7ParentAt(cell, 3)); // '08004'
     * ```
     *
     * @param index - Packed Z7 index.
     * @param resolution - Target resolution (0-20).
     * @returns Ancestor index as BigInt.
     */
    igeo7ParentAt(index: bigint, resolution: number): bigint {
        return this._u64(this._module.igeo7_parent_at(index, resolution));
    }

    /**
     * Return all 6 neighbour indices of a Z7 cell, in GBT directions 1-6.
     *
     * Invalid neighbours (e.g. one direction on the 12 pentagons) are the
     * sentinel `UINT64_MAX` (`0xFFFFFFFFFFFFFFFFn`). Use {@link igeo7IsValid}
     * to filter them out.
     *
     * ```ts
     * const cell = dggs.igeo7FromString('0800432');
     * const ns = dggs.igeo7Neighbours(cell)
     *   .filter(n => dggs.igeo7IsValid(n))
     *   .map(n => dggs.igeo7ToString(n));
     * ```
     *
     * @param index - Packed Z7 index.
     * @returns Array of exactly 6 BigInt neighbour indices.
     */
    igeo7Neighbours(index: bigint): bigint[] {
        const raw = this._module.igeo7_get_neighbours(index) as bigint[];
        return raw.map(n => this._u64(n));
    }

    /**
     * Single neighbour of a Z7 cell by GBT direction (1-6).
     *
     * Returns the invalid sentinel (`UINT64_MAX`) when `direction` is outside
     * `[1, 6]` or when the requested neighbour is excluded (pentagons).
     *
     * @param index - Packed Z7 index.
     * @param direction - Direction number, 1-6.
     * @returns Neighbour index as BigInt.
     */
    igeo7Neighbour(index: bigint, direction: number): bigint {
        return this._u64(this._module.igeo7_get_neighbour(index, direction));
    }

    /**
     * Position (1-20) of the first non-zero digit slot in a Z7 index.
     * Returns `0` when no non-zero digit exists (centre of the base cell).
     *
     * @param index - Packed Z7 index.
     * @returns Position of first non-zero digit, or 0.
     */
    igeo7FirstNonZero(index: bigint): number {
        return this._module.igeo7_first_non_zero(index);
    }

    /**
     * Whether a packed Z7 index is valid (i.e. not the `UINT64_MAX` sentinel).
     *
     * @param index - Packed Z7 index.
     * @returns `true` if valid, `false` for the invalid sentinel.
     */
    igeo7IsValid(index: bigint): boolean {
        return this._module.igeo7_is_valid(index);
    }

    /**
     * Convert a geodetic latitude (WGS84 ellipsoid) to its authalic latitude
     * on the equal-area sphere. Implementation follows Karney (2022) — same
     * polynomial used by the `igeo7_geo_to_authalic` DuckDB scalar function.
     *
     * Longitude is unaffected; only latitude is transformed.
     *
     * @param latDeg - Geodetic latitude in degrees, range `[-90, 90]`.
     * @returns Authalic latitude in degrees.
     */
    igeo7GeoToAuthalic(latDeg: number): number {
        return this._module.igeo7_geo_to_authalic(latDeg);
    }

    /**
     * Inverse of {@link igeo7GeoToAuthalic} — convert an authalic latitude
     * back to geodetic.
     *
     * @param latDeg - Authalic latitude in degrees.
     * @returns Geodetic latitude (WGS84) in degrees.
     */
    igeo7AuthalicToGeo(latDeg: number): number {
        return this._module.igeo7_authalic_to_geo(latDeg);
    }

    /**
     * Apply {@link igeo7GeoToAuthalic} (or its inverse) to every coordinate of
     * a GeoJSON geometry, feature, or feature collection. Mirrors the
     * `igeo7_geo_to_authalic` / `igeo7_authalic_to_geo` DuckDB functions
     * (which take/return `GEOMETRY`); this is the WASM equivalent for
     * GeoJSON-shaped inputs.
     *
     * The input is **deep-cloned** — the source object is not mutated.
     * Geometries with `null` or unsupported types are returned unchanged.
     *
     * @param input - Any GeoJSON geometry, feature, or feature collection.
     * @param direction - `'geoToAuthalic'` (default) or `'authalicToGeo'`.
     * @returns A new GeoJSON object of the same shape with transformed lats.
     */
    igeo7TransformGeoJson<T extends GeoJSON>(
        input: T,
        direction: 'geoToAuthalic' | 'authalicToGeo' = 'geoToAuthalic',
    ): T {
        const fn = direction === 'authalicToGeo'
            ? (lat: number) => this._module.igeo7_authalic_to_geo(lat)
            : (lat: number) => this._module.igeo7_geo_to_authalic(lat);
        return transformGeoJsonLatitudes(input, fn);
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// GeoJSON latitude transform helper (used by igeo7TransformGeoJson)
// ─────────────────────────────────────────────────────────────────────────────

type Pos = number[];

function transformPos(pos: Pos, fn: (lat: number) => number): Pos {
    // GeoJSON positions are [lng, lat, ...]; only lat (index 1) is touched,
    // any z/m values trail through untouched.
    const out = pos.slice();
    if (out.length >= 2) out[1] = fn(out[1]);
    return out;
}

function transformCoords(coords: any, depth: number, fn: (lat: number) => number): any {
    if (depth === 0) return transformPos(coords as Pos, fn);
    return (coords as any[]).map(c => transformCoords(c, depth - 1, fn));
}

const COORD_DEPTH: Record<string, number> = {
    Point: 0,
    LineString: 1,
    MultiPoint: 1,
    Polygon: 2,
    MultiLineString: 2,
    MultiPolygon: 3,
};

function transformGeometry(geom: any, fn: (lat: number) => number): any {
    if (!geom || typeof geom.type !== 'string') return geom;
    if (geom.type === 'GeometryCollection') {
        return {
            ...geom,
            geometries: (geom.geometries || []).map((g: any) => transformGeometry(g, fn)),
        };
    }
    const depth = COORD_DEPTH[geom.type];
    if (depth === undefined || !geom.coordinates) return geom;
    return { ...geom, coordinates: transformCoords(geom.coordinates, depth, fn) };
}

function transformGeoJsonLatitudes<T>(input: T, fn: (lat: number) => number): T {
    const node = input as any;
    if (!node || typeof node.type !== 'string') return input;
    switch (node.type) {
        case 'FeatureCollection':
            return {
                ...node,
                features: (node.features || []).map((f: any) => transformGeoJsonLatitudes(f, fn)),
            } as T;
        case 'Feature':
            return { ...node, geometry: transformGeometry(node.geometry, fn) } as T;
        default:
            return transformGeometry(node, fn) as T;
    }
}
