[webdggrid](../globals.md) / Webdggrid

# Class: Webdggrid

Defined in: [webdggrid.ts:506](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L506)

Main entry point for the WebDggrid library.

`Webdggrid` wraps the DGGRID C++ library compiled to WebAssembly and exposes
methods for:
- **Grid configuration** — choose topology, projection, aperture, and
  resolution via [setDggs](#setdggs) / [setResolution](#setresolution).
- **Coordinate conversion** — convert between geographic coordinates and
  DGGS cell IDs (sequence numbers) with [geoToSequenceNum](#geotosequencenum) and
  [sequenceNumToGeo](#sequencenumtogeo).
- **Grid geometry** — retrieve the polygon boundary of any cell with
  [sequenceNumToGrid](#sequencenumtogrid) or export a ready-to-render GeoJSON
  `FeatureCollection` with [sequenceNumToGridFeatureCollection](#sequencenumtogridfeaturecollection).
- **Grid statistics** — query cell counts, areas, and spacings with
  [nCells](#ncells), [cellAreaKM](#cellareakm), and [cellDistKM](#celldistkm).

## Quick start

```ts
import { Webdggrid } from 'webdggrid';

const dggs = await Webdggrid.load();

// Convert a geographic point to its DGGS cell ID at resolution 5
const [cellId] = dggs.geoToSequenceNum([[-73.9857, 40.7484]], 5);

// Get the polygon boundary of that cell as GeoJSON
const geojson = dggs.sequenceNumToGridFeatureCollection([cellId], 5);
```

## Lifecycle

The WASM module is a singleton. Call [Webdggrid.load](#load) once and reuse
the returned instance throughout your application. Call
[Webdggrid.unload](#unload) when you are completely done to free memory.

## Properties

### \_module

> `protected` **\_module**: `any`

Defined in: [webdggrid.ts:529](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L529)

***

### dggs

> **dggs**: [`IDGGSProps`](../interfaces/IDGGSProps.md) = `DEFAULT_DGGS`

Defined in: [webdggrid.ts:515](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L515)

The active DGGS configuration used by all conversion and statistics
methods. Change it at any time via [setDggs](#setdggs).

Defaults to ISEA4H (ISEA projection, aperture 4, hexagon topology,
pole at 0° N 0° E, azimuth 0°).

***

### resolution

> **resolution**: `number` = `DEFAULT_RESOLUTION`

Defined in: [webdggrid.ts:527](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L527)

The active grid resolution. Higher values produce finer, smaller cells.
The valid range depends on the aperture — for aperture 4 the practical
limit is around resolution 15 before cell counts become unwieldy.

Change via [setResolution](#setresolution) or pass an explicit `resolution`
argument to any conversion method.

Defaults to `1`.

***

### Z3\_BITS\_PER\_DIGIT

> `readonly` `static` **Z3\_BITS\_PER\_DIGIT**: `2n` = `2n`

Defined in: [webdggrid.ts:2009](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2009)

**`Internal`**

***

### Z3\_DIGIT\_MASK

> `readonly` `static` **Z3\_DIGIT\_MASK**: `3n` = `3n`

Defined in: [webdggrid.ts:2010](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2010)

**`Internal`**

***

### Z3\_MAX\_RES

> `readonly` `static` **Z3\_MAX\_RES**: `30` = `30`

Defined in: [webdggrid.ts:2008](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2008)

**`Internal`**

***

### Z3\_QUAD\_MASK

> `readonly` `static` **Z3\_QUAD\_MASK**: `17293822569102704640n` = `0xF000000000000000n`

Defined in: [webdggrid.ts:2012](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2012)

**`Internal`**

***

### Z3\_QUAD\_OFFSET

> `readonly` `static` **Z3\_QUAD\_OFFSET**: `60n` = `60n`

Defined in: [webdggrid.ts:2011](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2011)

**`Internal`**

***

### Z7\_BITS\_PER\_DIGIT

> `readonly` `static` **Z7\_BITS\_PER\_DIGIT**: `3n` = `3n`

Defined in: [webdggrid.ts:2002](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2002)

**`Internal`**

***

### Z7\_DIGIT\_MASK

> `readonly` `static` **Z7\_DIGIT\_MASK**: `7n` = `7n`

Defined in: [webdggrid.ts:2003](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2003)

**`Internal`**

***

### Z7\_MAX\_RES

> `readonly` `static` **Z7\_MAX\_RES**: `20` = `20`

Defined in: [webdggrid.ts:2001](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2001)

**`Internal`**

***

### Z7\_QUAD\_MASK

> `readonly` `static` **Z7\_QUAD\_MASK**: `17293822569102704640n` = `0xF000000000000000n`

Defined in: [webdggrid.ts:2005](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2005)

**`Internal`**

***

### Z7\_QUAD\_OFFSET

> `readonly` `static` **Z7\_QUAD\_OFFSET**: `60n` = `60n`

Defined in: [webdggrid.ts:2004](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2004)

**`Internal`**

***

### ZORDER\_BITS\_PER\_DIGIT

> `readonly` `static` **ZORDER\_BITS\_PER\_DIGIT**: `2n` = `2n`

Defined in: [webdggrid.ts:2016](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2016)

**`Internal`**

***

### ZORDER\_DIGIT\_MASK

> `readonly` `static` **ZORDER\_DIGIT\_MASK**: `3n` = `3n`

Defined in: [webdggrid.ts:2017](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2017)

**`Internal`**

***

### ZORDER\_MAX\_RES

> `readonly` `static` **ZORDER\_MAX\_RES**: `30` = `30`

Defined in: [webdggrid.ts:2015](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2015)

**`Internal`**

***

### ZORDER\_QUAD\_MASK

> `readonly` `static` **ZORDER\_QUAD\_MASK**: `17293822569102704640n` = `0xF000000000000000n`

Defined in: [webdggrid.ts:2019](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2019)

**`Internal`**

***

### ZORDER\_QUAD\_OFFSET

> `readonly` `static` **ZORDER\_QUAD\_OFFSET**: `60n` = `60n`

Defined in: [webdggrid.ts:2018](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2018)

**`Internal`**

## Methods

### \_main()

> **\_main**(): `any`

Defined in: [webdggrid.ts:671](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L671)

**`Internal`**

Internal test helper that invokes the WASM module's `_main` entry point.
Not intended for production use.

#### Returns

`any`

***

### cellAreaKM()

> **cellAreaKM**(`resolution?`): `number`

Defined in: [webdggrid.ts:722](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L722)

Returns the average area of a single cell in square kilometres at the
given resolution.

Because ISEA guarantees equal-area cells, all cells have the same area
when using the `ISEA` projection. With `FULLER` the value is an average.

```ts
const areakm2 = dggs.cellAreaKM(5);
```

#### Parameters

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level to query. Defaults to the instance's
  current [resolution](#cellareakm).

#### Returns

`number`

Average cell area in km².

***

### cellDistKM()

> **cellDistKM**(`resolution?`): `number`

Defined in: [webdggrid.ts:745](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L745)

Returns the average centre-to-centre distance between neighbouring cells
in kilometres at the given resolution.

This is useful for estimating spatial join radii or selecting a
resolution that matches a target spatial scale.

```ts
const spacingKm = dggs.cellDistKM(5);
```

#### Parameters

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level to query. Defaults to the instance's
  current [resolution](#celldistkm).

#### Returns

`number`

Average cell spacing in km.

***

### geodesicDirect()

> **geodesicDirect**(`from`, `azimuths`, `distancesKM`): `Position`[]

Defined in: [webdggrid.ts:873](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L873)

Solves the direct geodesic problem in the grid's [Datum](../enumerations/Datum.md): the
point reached by travelling `distancesKM[i]` from `from[i]` along
`azimuths[i]` (degrees clockwise from north) (DGGRID 9.31). A negative
distance travels the opposite way.

```ts
// 100 km due east of Null Island
const [[lng, lat]] = dggs.geodesicDirect([[0, 0]], [90], [100]);
```

#### Parameters

##### from

`Position`[]

`[lng, lat]` start points.

##### azimuths

`number`[]

Start azimuths in degrees, one per point.

##### distancesKM

`number`[]

Distances in km, one per point.

#### Returns

`Position`[]

The destination `[lng, lat]` of each point, longitude in
  [-180, 180].

#### Throws

If the arrays differ in length or an input is out of range or
  not finite.

***

### geodesicInverse()

> **geodesicInverse**(`from`, `to`): [`GeodesicInverse`](../interfaces/GeodesicInverse.md)[]

Defined in: [webdggrid.ts:831](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L831)

Solves the inverse geodesic problem for each pair of points in the
grid's [Datum](../enumerations/Datum.md): the length of the shortest path from `from[i]` to
`to[i]` and its forward azimuth at `from[i]` (DGGRID 9.31). On the
authalic sphere that path is a great circle; on `WGS84` it is the
ellipsoidal geodesic.

```ts
const [{ distanceKM, azimuth }] = dggs.geodesicInverse(
    [[-74.006, 40.7128]], [[-0.1276, 51.5072]]);
```

#### Parameters

##### from

`Position`[]

`[lng, lat]` start points.

##### to

`Position`[]

`[lng, lat]` end points, one per start point.

#### Returns

[`GeodesicInverse`](../interfaces/GeodesicInverse.md)[]

One [GeodesicInverse](../interfaces/GeodesicInverse.md) per pair.

#### Throws

If the arrays differ in length or a coordinate is out of range.

***

### geoDistanceKM()

> **geoDistanceKM**(`from`, `to`): `number`[]

Defined in: [webdggrid.ts:797](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L797)

Returns the distance in kilometres from each point in `from` to the
point at the same index in `to`, in the grid's [Datum](../enumerations/Datum.md):

- `AUTHALIC_SPHERE` — great-circle distance on the grid sphere (see
  [IDGGSProps.sphereRadiusKm](../interfaces/IDGGSProps.md#sphereradiuskm)).
- `WGS84` — geodesic distance on the WGS84 ellipsoid (DGGRID 9.31
  `DgGeodesic`, which converges for every pair of points, antipodal
  ones included).

```ts
dggs.setDggs({ ...dggs.dggs, datum: Datum.WGS84 }, 5);
const [km] = dggs.geoDistanceKM([[-74.006, 40.7128]], [[-0.1276, 51.5072]]);
```

#### Parameters

##### from

`Position`[]

`[lng, lat]` start points.

##### to

`Position`[]

`[lng, lat]` end points, one per start point.

#### Returns

`number`[]

One distance in km per pair.

#### Throws

If the arrays differ in length or a coordinate is out of range.

***

### geoToGeo()

> **geoToGeo**(`coordinates`, `resolution?`): `Position`[]

Defined in: [webdggrid.ts:1044](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1044)

Snaps an array of geographic coordinates to the centroid of the DGGS
cell that contains each point.

This is equivalent to calling [geoToSequenceNum](#geotosequencenum) followed by
[sequenceNumToGeo](#sequencenumtogeo) but is more efficient because it avoids
returning the intermediate sequence numbers.

Useful for spatial aggregation: all points that fall within the same
cell will map to the identical centroid coordinate.

Coordinates must be in **`[lng, lat]`** order.

```ts
const snapped = dggs.geoToGeo(
  [[-74.006, 40.7128], [-74.010, 40.720]],
  5
);
// Both points snap to the same centroid if they share a cell
```

#### Parameters

##### coordinates

`number`[][]

Array of `[lng, lat]` pairs in decimal degrees.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which to perform the snapping. Defaults
  to the instance's current [resolution](#geotogeo).

#### Returns

`Position`[]

Array of `[lng, lat]` cell centroid positions, one per input
  coordinate, in the same order.

***

### geoToPlane()

> **geoToPlane**(`coordinates`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2284](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2284)

Converts geographic coordinates to PLANE coordinates.

#### Parameters

##### coordinates

`number`[][]

Array of `[lng, lat]` pairs

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{x, y}` plane coordinates

***

### geoToProjtri()

> **geoToProjtri**(`coordinates`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2305](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2305)

Converts geographic coordinates to PROJTRI coordinates.

#### Parameters

##### coordinates

`number`[][]

Array of `[lng, lat]` pairs

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{tnum, x, y}` projection triangle coordinates

***

### geoToQ2dd()

> **geoToQ2dd**(`coordinates`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2330](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2330)

Converts geographic coordinates to Q2DD coordinates.

#### Parameters

##### coordinates

`number`[][]

Array of `[lng, lat]` pairs

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{quad, x, y}` quad 2D double coordinates

***

### geoToQ2di()

> **geoToQ2di**(`coordinates`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2355](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2355)

Converts geographic coordinates to Q2DI coordinates.

#### Parameters

##### coordinates

`number`[][]

Array of `[lng, lat]` pairs

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{quad, i, j}` quad 2D integer coordinates

***

### geoToSequenceNum()

> **geoToSequenceNum**(`coordinates`, `resolution?`): `bigint`[]

Defined in: [webdggrid.ts:963](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L963)

Converts an array of geographic coordinates to their corresponding DGGS
cell sequence numbers (cell IDs) at the given resolution.

Each coordinate is mapped to the single cell whose boundary contains it.
Multiple coordinates that fall within the same cell will return the same
sequence number.

Coordinates must be supplied in **`[lng, lat]`** order (GeoJSON
convention), **not** `[lat, lng]`.

```ts
// New York City
const ids = dggs.geoToSequenceNum([[-74.006, 40.7128]], 5);
console.log(ids); // [12345n]

// Multiple points at once
const ids2 = dggs.geoToSequenceNum(
  [[-74.006, 40.7128], [2.3522, 48.8566]],
  5
);
```

#### Parameters

##### coordinates

`number`[][]

Array of `[lng, lat]` pairs in decimal degrees.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which to perform the lookup. Defaults
  to the instance's current [resolution](#geotosequencenum).

#### Returns

`bigint`[]

Array of `BigInt` sequence numbers, one per input coordinate,
  in the same order.

***

### getResolution()

> **getResolution**(): `number`

Defined in: [webdggrid.ts:647](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L647)

Returns the currently active grid resolution.

```ts
dggs.setResolution(7);
console.log(dggs.getResolution()); // 7
```

#### Returns

`number`

The current resolution level.

***

### gridStatCLS()

> **gridStatCLS**(`resolution?`): `number`

Defined in: [webdggrid.ts:769](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L769)

Returns the characteristic length scale (CLS) of the grid at the given
resolution — defined as the square root of the average cell area.

CLS provides a single scalar that summarises the spatial granularity of
the grid, useful for comparing resolutions across different DGGS
configurations.

```ts
const cls = dggs.gridStatCLS(4);
```

#### Parameters

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level to query. Defaults to the instance's
  current [resolution](#gridstatcls).

#### Returns

`number`

Grid CLS value.

***

### igeo7AuthalicToGeo()

> **igeo7AuthalicToGeo**(`latDeg`): `number`

Defined in: [webdggrid.ts:3071](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L3071)

Inverse of [igeo7GeoToAuthalic](#igeo7geotoauthalic) — convert an authalic latitude
back to geodetic.

#### Parameters

##### latDeg

`number`

Authalic latitude in degrees.

#### Returns

`number`

Geodetic latitude (WGS84) in degrees.

***

### igeo7Encode()

> **igeo7Encode**(`base`, `digits`): `bigint`

Defined in: [webdggrid.ts:2911](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2911)

Pack a base cell and exactly 20 digit slots into a 64-bit Z7 index.

Use digit value `7` for every slot beyond the desired resolution.
Field values are masked internally — no range-check is required.

```ts
// Reconstruct '0800432' — base=8, resolution=5
const idx = dggs.igeo7Encode(
  8, [0,0,4,3,2, 7,7,7,7,7, 7,7,7,7,7, 7,7,7,7,7]
);
// idx === dggs.igeo7FromString('0800432')
```

#### Parameters

##### base

`number`

Base cell (0-11).

##### digits

`number`[]

Exactly 20 digit values (0-7 each).

#### Returns

`bigint`

Packed Z7 index as BigInt.

#### Throws

If `digits.length !== 20`.

***

### igeo7FirstNonZero()

> **igeo7FirstNonZero**(`index`): `number`

Defined in: [webdggrid.ts:3036](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L3036)

Position (1-20) of the first non-zero digit slot in a Z7 index.
Returns `0` when no non-zero digit exists (centre of the base cell).

#### Parameters

##### index

`bigint`

Packed Z7 index.

#### Returns

`number`

Position of first non-zero digit, or 0.

***

### igeo7FromString()

> **igeo7FromString**(`s`): `bigint`

Defined in: [webdggrid.ts:2871](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2871)

Parse a Z7 compact string into a packed 64-bit index.

```ts
const idx = dggs.igeo7FromString('0800432');
// idx is a BigInt packed index for base=8, digits=[0,0,4,3,2], res=5
```

#### Parameters

##### s

`string`

Compact Z7 string (2-digit base + digit characters).

#### Returns

`bigint`

Packed index as BigInt (unsigned).

***

### igeo7GeoToAuthalic()

> **igeo7GeoToAuthalic**(`latDeg`): `number`

Defined in: [webdggrid.ts:3060](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L3060)

Convert a geodetic latitude (WGS84 ellipsoid) to its authalic latitude
on the equal-area sphere. Implementation follows Karney (2022) — same
polynomial used by the `igeo7_geo_to_authalic` DuckDB scalar function.

Longitude is unaffected; only latitude is transformed.

#### Parameters

##### latDeg

`number`

Geodetic latitude in degrees, range `[-90, 90]`.

#### Returns

`number`

Authalic latitude in degrees.

***

### igeo7GetBaseCell()

> **igeo7GetBaseCell**(`index`): `number`

Defined in: [webdggrid.ts:2940](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2940)

Extract the base cell (0-11) of a packed Z7 index.

#### Parameters

##### index

`bigint`

Packed Z7 index.

#### Returns

`number`

Base cell ID.

***

### igeo7GetDigit()

> **igeo7GetDigit**(`index`, `position`): `number`

Defined in: [webdggrid.ts:2952](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2952)

Extract the `i`-th digit (1-20) of a packed Z7 index.
Positions outside `[1, 20]` return `7` (matches DuckDB extension).

#### Parameters

##### index

`bigint`

Packed Z7 index.

##### position

`number`

Digit position, 1-based.

#### Returns

`number`

Digit value (0-7).

***

### igeo7GetResolution()

> **igeo7GetResolution**(`index`): `number`

Defined in: [webdggrid.ts:2930](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2930)

Extract the resolution (0-20) of a packed Z7 index.

#### Parameters

##### index

`bigint`

Packed Z7 index.

#### Returns

`number`

Resolution level.

***

### igeo7IsValid()

> **igeo7IsValid**(`index`): `boolean`

Defined in: [webdggrid.ts:3046](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L3046)

Whether a packed Z7 index is valid (i.e. not the `UINT64_MAX` sentinel).

#### Parameters

##### index

`bigint`

Packed Z7 index.

#### Returns

`boolean`

`true` if valid, `false` for the invalid sentinel.

***

### igeo7Neighbour()

> **igeo7Neighbour**(`index`, `direction`): `bigint`

Defined in: [webdggrid.ts:3025](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L3025)

Single neighbour of a Z7 cell by GBT direction (1-6).

Returns the invalid sentinel (`UINT64_MAX`) when `direction` is outside
`[1, 6]` or when the requested neighbour is excluded (pentagons).

#### Parameters

##### index

`bigint`

Packed Z7 index.

##### direction

`number`

Direction number, 1-6.

#### Returns

`bigint`

Neighbour index as BigInt.

***

### igeo7Neighbours()

> **igeo7Neighbours**(`index`): `bigint`[]

Defined in: [webdggrid.ts:3010](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L3010)

Return all 6 neighbour indices of a Z7 cell, in GBT directions 1-6.

Invalid neighbours (e.g. one direction on the 12 pentagons) are the
sentinel `UINT64_MAX` (`0xFFFFFFFFFFFFFFFFn`). Use [igeo7IsValid](#igeo7isvalid)
to filter them out.

```ts
const cell = dggs.igeo7FromString('0800432');
const ns = dggs.igeo7Neighbours(cell)
  .filter(n => dggs.igeo7IsValid(n))
  .map(n => dggs.igeo7ToString(n));
```

#### Parameters

##### index

`bigint`

Packed Z7 index.

#### Returns

`bigint`[]

Array of exactly 6 BigInt neighbour indices.

***

### igeo7Parent()

> **igeo7Parent**(`index`): `bigint`

Defined in: [webdggrid.ts:2970](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2970)

Parent of a Z7 cell — one hierarchy level up.

At resolution 0 the cell is its own parent (the result has resolution 0
and the same base cell).

```ts
const child = dggs.igeo7FromString('0800432');
dggs.igeo7ToString(dggs.igeo7Parent(child)); // '080043'
```

#### Parameters

##### index

`bigint`

Packed Z7 index.

#### Returns

`bigint`

Parent index as BigInt.

***

### igeo7ParentAt()

> **igeo7ParentAt**(`index`, `resolution`): `bigint`

Defined in: [webdggrid.ts:2989](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2989)

Ancestor of a Z7 cell at a specific resolution.

Keeps digits `1..resolution` and fills the remainder with padding
(`7`). The argument is clamped to `[0, 20]`.

```ts
const cell = dggs.igeo7FromString('0800432');
dggs.igeo7ToString(dggs.igeo7ParentAt(cell, 3)); // '08004'
```

#### Parameters

##### index

`bigint`

Packed Z7 index.

##### resolution

`number`

Target resolution (0-20).

#### Returns

`bigint`

Ancestor index as BigInt.

***

### igeo7ToString()

> **igeo7ToString**(`index`): `string`

Defined in: [webdggrid.ts:2888](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2888)

Render a packed Z7 index as its compact string form.

Stops at the first padding digit (value 7), producing a string whose
length reflects the cell's resolution (`2 + resolution` characters).

```ts
dggs.igeo7ToString(dggs.igeo7FromString('0800432')); // '0800432'
```

#### Parameters

##### index

`bigint`

Packed Z7 index.

#### Returns

`string`

Compact Z7 string.

***

### igeo7TransformGeoJson()

> **igeo7TransformGeoJson**\<`T`\>(`input`, `direction?`): `T`

Defined in: [webdggrid.ts:3089](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L3089)

Apply [igeo7GeoToAuthalic](#igeo7geotoauthalic) (or its inverse) to every coordinate of
a GeoJSON geometry, feature, or feature collection. Mirrors the
`igeo7_geo_to_authalic` / `igeo7_authalic_to_geo` DuckDB functions
(which take/return `GEOMETRY`); this is the WASM equivalent for
GeoJSON-shaped inputs.

The input is **deep-cloned** — the source object is not mutated.
Geometries with `null` or unsupported types are returned unchanged.

#### Type Parameters

##### T

`T` *extends* `GeoJSON`

#### Parameters

##### input

`T`

Any GeoJSON geometry, feature, or feature collection.

##### direction?

`"geoToAuthalic"` \| `"authalicToGeo"`

`'geoToAuthalic'` (default) or `'authalicToGeo'`.

#### Returns

`T`

A new GeoJSON object of the same shape with transformed lats.

***

### nCells()

> **nCells**(`resolution?`): `number`

Defined in: [webdggrid.ts:699](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L699)

Returns the total number of cells that tile the entire globe at the
given resolution under the current DGGS configuration.

Cell counts grow exponentially with resolution. For the default ISEA4H
grid:

| Resolution | Approx. cell count |
|---|---|
| 1 | 42 |
| 2 | 162 |
| 3 | 642 |
| 4 | 2 562 |
| 5 | 10 242 |
| 6 | 40 962 |

```ts
const total = dggs.nCells(3); // 642
```

#### Parameters

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level to query. Defaults to the instance's
  current [resolution](#ncells).

#### Returns

`number`

Total number of cells at the given resolution.

***

### projtriToGeo()

> **projtriToGeo**(`coords`, `resolution?`): `Position`[]

Defined in: [webdggrid.ts:2702](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2702)

Converts PROJTRI coordinates to geographic coordinates.

#### Parameters

##### coords

`object`[]

Array of `{tnum, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`Position`[]

Array of `[lng, lat]` positions

***

### projtriToPlane()

> **projtriToPlane**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2739](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2739)

Converts PROJTRI coordinates to PLANE coordinates.

#### Parameters

##### coords

`object`[]

Array of `{tnum, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{x, y}` plane coordinates

***

### projtriToQ2dd()

> **projtriToQ2dd**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2761](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2761)

Converts PROJTRI coordinates to Q2DD coordinates.

#### Parameters

##### coords

`object`[]

Array of `{tnum, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{quad, x, y}` quad 2D double coordinates

***

### projtriToQ2di()

> **projtriToQ2di**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2787](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2787)

Converts PROJTRI coordinates to Q2DI coordinates.

#### Parameters

##### coords

`object`[]

Array of `{tnum, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{quad, i, j}` quad 2D integer coordinates

***

### projtriToSequenceNum()

> **projtriToSequenceNum**(`coords`, `resolution?`): `bigint`[]

Defined in: [webdggrid.ts:2724](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2724)

Converts PROJTRI coordinates to sequence numbers.

#### Parameters

##### coords

`object`[]

Array of `{tnum, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`bigint`[]

Array of cell IDs

***

### q2ddToGeo()

> **q2ddToGeo**(`coords`, `resolution?`): `Position`[]

Defined in: [webdggrid.ts:2587](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2587)

Converts Q2DD coordinates to geographic coordinates.

#### Parameters

##### coords

`object`[]

Array of `{quad, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`Position`[]

Array of `[lng, lat]` positions

***

### q2ddToPlane()

> **q2ddToPlane**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2624](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2624)

Converts Q2DD coordinates to PLANE coordinates.

#### Parameters

##### coords

`object`[]

Array of `{quad, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{x, y}` plane coordinates

***

### q2ddToProjtri()

> **q2ddToProjtri**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2646](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2646)

Converts Q2DD coordinates to PROJTRI coordinates.

#### Parameters

##### coords

`object`[]

Array of `{quad, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{tnum, x, y}` projection triangle coordinates

***

### q2ddToQ2di()

> **q2ddToQ2di**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2672](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2672)

Converts Q2DD coordinates to Q2DI coordinates.

#### Parameters

##### coords

`object`[]

Array of `{quad, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{quad, i, j}` quad 2D integer coordinates

***

### q2ddToSequenceNum()

> **q2ddToSequenceNum**(`coords`, `resolution?`): `bigint`[]

Defined in: [webdggrid.ts:2609](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2609)

Converts Q2DD coordinates to sequence numbers.

#### Parameters

##### coords

`object`[]

Array of `{quad, x, y}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`bigint`[]

Array of cell IDs

***

### q2diToGeo()

> **q2diToGeo**(`coords`, `resolution?`): `Position`[]

Defined in: [webdggrid.ts:2472](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2472)

Converts Q2DI coordinates to geographic coordinates.

#### Parameters

##### coords

`object`[]

Array of `{quad, i, j}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`Position`[]

Array of `[lng, lat]` positions

***

### q2diToPlane()

> **q2diToPlane**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2509](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2509)

Converts Q2DI coordinates to PLANE coordinates.

#### Parameters

##### coords

`object`[]

Array of `{quad, i, j}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{x, y}` plane coordinates

***

### q2diToProjtri()

> **q2diToProjtri**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2531](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2531)

Converts Q2DI coordinates to PROJTRI coordinates.

#### Parameters

##### coords

`object`[]

Array of `{quad, i, j}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{tnum, x, y}` projection triangle coordinates

***

### q2diToQ2dd()

> **q2diToQ2dd**(`coords`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2557](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2557)

Converts Q2DI coordinates to Q2DD coordinates.

#### Parameters

##### coords

`object`[]

Array of `{quad, i, j}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{quad, x, y}` quad 2D double coordinates

***

### q2diToSequenceNum()

> **q2diToSequenceNum**(`coords`, `resolution?`): `bigint`[]

Defined in: [webdggrid.ts:2494](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2494)

Converts Q2DI coordinates to sequence numbers.

#### Parameters

##### coords

`object`[]

Array of `{quad, i, j}` coordinates

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`bigint`[]

Array of cell IDs

***

### quadtreeToSequenceNum()

> **quadtreeToSequenceNum**(`quadtreeValue`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1967](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1967)

Converts a QUADTREE index (DGGRID 9.3) to a SEQNUM cell ID. See
[sequenceNumToQuadtree](#sequencenumtoquadtree).

#### Parameters

##### quadtreeValue

`bigint`

The QUADTREE index (BigInt).

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the index (0–29). Defaults to the
  instance's current [resolution](#quadtreetosequencenum).

#### Returns

`bigint`

The sequence number of the cell.

#### Throws

If the grid is not a pure aperture 4 triangle grid.

***

### sequenceNumAllParents()

> **sequenceNumAllParents**(`sequenceNum`, `resolution?`): `bigint`[][]

Defined in: [webdggrid.ts:1351](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1351)

Returns **all** parent cells that touch each input cell at the coarser
resolution (resolution - 1).

Unlike [sequenceNumParent](#sequencenumparent) which returns only the primary
(containing) parent, this method returns every parent cell whose area
overlaps with the child cell. For interior cells this is typically 1;
for cells on a parent boundary it may be 2 or more.

The **first element** of each inner array is always the primary
(containing) parent — the same value returned by
[sequenceNumParent](#sequencenumparent).

```ts
const allParents = dggs.sequenceNumAllParents([256n], 3);
// allParents[0] = [65n, 66n]  — 65 is the containing parent,
//                               66 is a touching neighbor parent
```

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs to query.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which the input IDs were generated
  (must be > 0). Defaults to the instance's current [resolution](#sequencenumallparents).

#### Returns

`bigint`[][]

A 2-D array: `result[i]` contains all parent cell IDs that
  touch `sequenceNum[i]`, with the primary parent first.

#### Throws

If `resolution` is 0 or negative, or if an invalid cell ID is
  provided.

***

### sequenceNumChildren()

> **sequenceNumChildren**(`sequenceNum`, `resolution?`): `bigint`[][]

Defined in: [webdggrid.ts:1412](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1412)

Returns all child cells at the next finer resolution (resolution + 1)
for each input cell.

The number of children depends on the aperture:
- Aperture 3: 3 children per parent
- Aperture 4: 4 children per parent
- Aperture 7: 7 children per parent

The output is a 2-D array: `result[i]` contains all children of
`sequenceNum[i]`.

```ts
const children = dggs.sequenceNumChildren([30n], 4);
// children[0] = [120n, 121n, 122n, 123n]  (at resolution 5, aperture 4)
```

::: info
Children always include both boundary and interior cells. The returned
cells completely cover the parent cell's area.
:::

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs whose children to find.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which the input IDs were generated.
  Defaults to the instance's current [resolution](#sequencenumchildren).

#### Returns

`bigint`[][]

A 2-D array of `BigInt[]`: `result[i]` is the array of child
  IDs for `sequenceNum[i]` at resolution + 1.

#### Throws

If an invalid cell ID is provided or if the maximum resolution
  is exceeded.

***

### sequenceNumIndexChildren()

> **sequenceNumIndexChildren**(`sequenceNum`, `resolution?`, `system?`): `bigint`[][]

Defined in: [webdggrid.ts:1524](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1524)

Returns the **indexing children** of each input cell at resolution + 1,
as defined by a hierarchical indexing system (Z3, Z7, ZORDER or QUADTREE).

The indexing children are the cells whose indexes extend the input's
index by one digit: up to 7 per cell for Z7, 3 for Z3, 4 for ZORDER on
aperture 4 (fewer below a pentagon). Unlike
[sequenceNumChildren](#sequencenumchildren), which returns every finer cell overlapping
the parent, these follow the index structure.

```ts
dggs.setDggs({ ...dggs.dggs, aperture: 7 }, 4);
const children = dggs.sequenceNumIndexChildren([100n], 4);
// children[0] — the Z7 children of cell 100 at resolution 5
```

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs whose indexing
  children to find.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the input IDs. Defaults to the
  instance's current [resolution](#sequencenumindexchildren).

##### system?

[`IndexingSystem`](../enumerations/IndexingSystem.md)

Indexing system to use. Defaults to the one matching
  the grid: Z7 for aperture 7, Z3 for aperture 3, ZORDER for aperture 4,
  QUADTREE for aperture 4 triangles.

#### Returns

`bigint`[][]

A 2-D array: `result[i]` holds the child IDs of
  `sequenceNum[i]` at resolution + 1.

#### Throws

If the system is not available for the grid (see
  [IndexingSystem](../enumerations/IndexingSystem.md)).

***

### sequenceNumIndexParent()

> **sequenceNumIndexParent**(`sequenceNum`, `resolution?`, `system?`): `bigint`[]

Defined in: [webdggrid.ts:1476](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1476)

Returns the **indexing parent** of each input cell at resolution - 1,
as defined by a hierarchical indexing system (Z3, Z7, ZORDER or QUADTREE).

The indexing parent is the cell whose index is the input's index with
the last digit removed. It is defined by the index's digit structure,
not geometry, so it need not match the spatial parent returned by
[sequenceNumParent](#sequencenumparent) (the coarser cell containing the input's
center).

```ts
dggs.setDggs({ ...dggs.dggs, aperture: 7 }, 5);
const parents = dggs.sequenceNumIndexParent([1000n], 5);
```

::: info
Requires DGGRID v9 indexing systems: pure-aperture hexagon grids (Z7
for aperture 7, Z3 for aperture 3, ZORDER for aperture 3 or 4),
aperture 4 diamond grids (ZORDER) and aperture 4 triangle grids
(QUADTREE). Aperture sequences are not supported.
:::

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs whose indexing parents
  to find.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the input IDs (must be > 0).
  Defaults to the instance's current [resolution](#sequencenumindexparent).

##### system?

[`IndexingSystem`](../enumerations/IndexingSystem.md)

Indexing system to use. Defaults to the one matching
  the grid: Z7 for aperture 7, Z3 for aperture 3, ZORDER for aperture 4,
  QUADTREE for aperture 4 triangles.

#### Returns

`bigint`[]

Array of `BigInt` parent cell IDs at resolution - 1, one per
  input cell, in the same order.

#### Throws

If resolution is 0, or the system is not available for the grid.

***

### sequenceNumNeighbors()

> **sequenceNumNeighbors**(`sequenceNum`, `resolution?`): `bigint`[][]

Defined in: [webdggrid.ts:1242](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1242)

Returns all neighboring cells (sharing an edge) for each input cell.

For hexagonal grids, each interior cell typically has 6 neighbors.
Pentagon cells and boundary cells may have fewer. Triangle topology
is not supported by the underlying DGGRID library.

The output is a 2-D array: `result[i]` contains all neighbors of
`sequenceNum[i]`.

```ts
const neighbors = dggs.sequenceNumNeighbors([123n], 5);
// neighbors[0] = [122n, 124n, 125n, 126n, 127n, 128n]
```

::: warning
Triangle topology is **not supported**. Attempting to retrieve neighbors
for a TRIANGLE grid will throw an error.
:::

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs whose neighbors to find.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which the IDs were generated. Defaults
  to the instance's current [resolution](#sequencenumneighbors).

#### Returns

`bigint`[][]

A 2-D array of `BigInt[]`: `result[i]` is the array of neighbor
  IDs for `sequenceNum[i]`.

#### Throws

If Triangle topology is used or if an invalid cell ID is provided.

***

### sequenceNumParent()

> **sequenceNumParent**(`sequenceNum`, `resolution?`): `bigint`[]

Defined in: [webdggrid.ts:1302](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1302)

Returns the parent cell at the next coarser resolution (resolution - 1)
for each input cell.

The parent-child relationship forms a hierarchical index structure. For
aperture 4 grids, each parent contains 4 children; for aperture 7, each
parent contains 7 children.

```ts
const parents = dggs.sequenceNumParent([123n, 456n], 5);
// parents = [30n, 114n]  (at resolution 4)
```

::: info
Calling this method at resolution 0 will throw an error because there
are no cells at resolution -1.
:::

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs whose parents to find.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which the input IDs were generated.
  Must be > 0. Defaults to the instance's current [resolution](#sequencenumparent).

#### Returns

`bigint`[]

Array of `BigInt` parent cell IDs at resolution - 1, one per
  input cell, in the same order.

#### Throws

If resolution is 0 or if an invalid cell ID is provided.

***

### sequenceNumToAreaKM()

> **sequenceNumToAreaKM**(`sequenceNum`, `resolution?`, `options?`): `number`[]

Defined in: [webdggrid.ts:917](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L917)

Returns the area in km² of each cell, measured with geodesic edges in
the grid's [Datum](../enumerations/Datum.md) (DGGRID 9.31): great-circle edges on the grid
sphere for `AUTHALIC_SPHERE`, ellipsoidal geodesics for `WGS84`.

Unlike [cellAreaKM](#cellareakm), the average area of a cell at a resolution,
this measures each cell's own boundary. On an equal-area projection
the values are close to the average (pentagons are 5/6 of a hexagon);
the small differences come from measuring geodesic rather than
projected edges. Add `densification` to follow the projected edges
more closely.

```ts
const [km2] = dggs.sequenceNumToAreaKM([1n], 5, { densification: 10 });
```

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the IDs. Defaults to the instance's
  current [resolution](#sequencenumtoareakm).

##### options?

`densification`: points inserted along each cell edge
  before measuring, 0–500 (default 0).

###### densification?

`number`

#### Returns

`number`[]

One area in km² per cell.

#### Throws

If an ID is out of range or `densification` is not 0–500.

***

### sequenceNumToGeo()

> **sequenceNumToGeo**(`sequenceNum`, `resolution?`): `Position`[]

Defined in: [webdggrid.ts:999](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L999)

Converts an array of DGGS cell sequence numbers to the geographic
coordinates of their centroids.

The returned coordinates are in **`[lng, lat]`** order (GeoJSON
convention).

```ts
const centroids = dggs.sequenceNumToGeo([1n, 2n, 3n], 3);
// [[lng0, lat0], [lng1, lat1], [lng2, lat2]]
```

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs to look up.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which the IDs were generated. Defaults
  to the instance's current [resolution](#sequencenumtogeo).

#### Returns

`Position`[]

Array of `[lng, lat]` centroid positions, one per input ID, in
  the same order.

#### Throws

If an ID is not a cell of the grid at this resolution (valid IDs
  are `1` to [nCells](#ncells)).

***

### sequenceNumToGrid()

> **sequenceNumToGrid**(`sequenceNum`, `resolution?`, `options?`): `Position`[][]

Defined in: [webdggrid.ts:1099](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1099)

Returns the polygon boundary vertices for each cell in `sequenceNum`.

Each cell is represented as an array of `[lng, lat]` vertex positions.
The ring is **not** automatically closed (the first and last vertex are
different) — close it yourself if your renderer requires it.

Prefer [sequenceNumToGridFeatureCollection](#sequencenumtogridfeaturecollection) when you need
GeoJSON output ready for a mapping library.

```ts
const rings = dggs.sequenceNumToGrid([1n, 2n], 3);
// rings[0] = [[lng0,lat0], [lng1,lat1], ..., [lng5,lat5]]  (hexagon)
```

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs whose boundaries to
  retrieve.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which the IDs were generated. Defaults
  to the instance's current [resolution](#sequencenumtogrid).

##### options?

`boolean` \| [`CellBoundaryOptions`](../interfaces/CellBoundaryOptions.md)

[CellBoundaryOptions](../interfaces/CellBoundaryOptions.md), or a boolean for
  `unwrap` alone. When `unwrap` is `true` (default),
  antimeridian-crossing rings are passed through
  [unwrapAntimeridianRing](../functions/unwrapAntimeridianRing.md) so longitudes stay contiguous (lons may
  exceed 180°). Required by MapLibre GL / Mapbox GL globe projection.
  Set it to `false` to receive the raw DGGRID output in `[-180, 180]` —
  required by Cesium's `GeoJsonDataSource` (which internally normalises
  lons and breaks polar caps under unwrap), and by any sphere-aware
  renderer that interpolates edges as great-circle arcs.
  `densification` and `edgeCrossings` add points along the edges.

#### Returns

`Position`[][]

A 2-D array: `result[i]` is the vertex ring of `sequenceNum[i]`.
  Each vertex is a `[lng, lat]` position.

#### Throws

If the WASM module encounters an invalid cell ID.

***

### sequenceNumToGridFeatureCollection()

> **sequenceNumToGridFeatureCollection**(`sequenceNum`, `resolution?`, `options?`): `FeatureCollection`\<`Polygon`, `object` & `object`\>

Defined in: [webdggrid.ts:1186](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1186)

Converts an array of DGGS cell IDs into a GeoJSON `FeatureCollection`
where each `Feature` is a `Polygon` representing the cell boundary.

This is the primary method for rendering DGGS cells with mapping
libraries such as MapLibre GL JS, Leaflet, or deck.gl.

Each feature includes:
- `geometry` — a closed `Polygon` in `[lng, lat]` coordinate order.
- `id` — the cell sequence number (converted to `string` recommended
  before passing to MapLibre to avoid BigInt serialisation errors).
- `properties.id` — same value as `id`, accessible inside layer
  expressions.

```ts
const ids = dggs.geoToSequenceNum([[-74.006, 40.7128]], 5);
const fc  = dggs.sequenceNumToGridFeatureCollection(ids, 5);

// MapLibre / structured-clone safe: convert BigInt → string
fc.features.forEach(f => {
  if (typeof f.id === 'bigint') f.id = f.id.toString();
  if (f.properties?.id) f.properties.id = f.properties.id.toString();
});

map.getSource('grid').setData(fc);
```

#### Parameters

##### sequenceNum

`bigint`[]

Array of `BigInt` cell IDs to convert.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which the IDs were generated. Defaults
  to the instance's current [resolution](#sequencenumtogridfeaturecollection).

##### options?

`boolean` \| [`CellBoundaryOptions`](../interfaces/CellBoundaryOptions.md)

Forwarded to [sequenceNumToGrid](#sequencenumtogrid): a boolean for
  `unwrap` (default `true`, MapLibre-style; pass `false` for Cesium and
  other great-circle-arc renderers), or [CellBoundaryOptions](../interfaces/CellBoundaryOptions.md).

#### Returns

`FeatureCollection`\<`Polygon`, `object` & `object`\>

A GeoJSON `FeatureCollection` of `Polygon` features, one per
  input cell ID.

***

### sequenceNumToPlane()

> **sequenceNumToPlane**(`sequenceNum`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2384](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2384)

Converts sequence numbers to PLANE coordinates.

#### Parameters

##### sequenceNum

`bigint`[]

Array of cell IDs

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{x, y}` plane coordinates

***

### sequenceNumToProjtri()

> **sequenceNumToProjtri**(`sequenceNum`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2402](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2402)

Converts sequence numbers to PROJTRI coordinates.

#### Parameters

##### sequenceNum

`bigint`[]

Array of cell IDs

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{tnum, x, y}` projection triangle coordinates

***

### sequenceNumToQ2dd()

> **sequenceNumToQ2dd**(`sequenceNum`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2424](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2424)

Converts sequence numbers to Q2DD coordinates.

#### Parameters

##### sequenceNum

`bigint`[]

Array of cell IDs

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{quad, x, y}` quad 2D double coordinates

***

### sequenceNumToQ2di()

> **sequenceNumToQ2di**(`sequenceNum`, `resolution?`): `object`[]

Defined in: [webdggrid.ts:2446](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2446)

Converts sequence numbers to Q2DI coordinates.

#### Parameters

##### sequenceNum

`bigint`[]

Array of cell IDs

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution level

#### Returns

`object`[]

Array of `{quad, i, j}` quad 2D integer coordinates

***

### sequenceNumToQuadtree()

> **sequenceNumToQuadtree**(`sequenceNum`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1942](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1942)

Converts a SEQNUM cell ID to a QUADTREE index (DGGRID 9.3).

QUADTREE indexes pure aperture 4 **triangle** grids: a root for each
of the 20 icosahedron-face triangles, then one 2-bit digit per
resolution (0 = center child, 1–3 = corner children). Packed INT64:
root in bits 63..59, digits in bits 58..1, coarsest first.

```ts
dggs.setDggs(dggsPreset('ISEA4TSQ'), 5);
const q = dggs.sequenceNumToQuadtree(100n, 5);
```

#### Parameters

##### sequenceNum

`bigint`

The cell sequence number to convert.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the input cell (0–29). Defaults to
  the instance's current [resolution](#sequencenumtoquadtree).

#### Returns

`bigint`

The QUADTREE index as a BigInt.

#### Throws

If the grid is not a pure aperture 4 triangle grid.

***

### sequenceNumToVertex2DD()

> **sequenceNumToVertex2DD**(`sequenceNum`, `resolution?`): [`Vertex2DDCoordinate`](../interfaces/Vertex2DDCoordinate.md)

Defined in: [webdggrid.ts:1572](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1572)

Convert a SEQNUM cell ID to VERTEX2DD (icosahedral vertex) coordinates.

VERTEX2DD addresses represent positions relative to the vertices and
triangular faces of the underlying icosahedron.

```ts
const vertex = dggs.sequenceNumToVertex2DD(100n, 5);
// vertex = { keep: true, vertNum: 1, triNum: 1, x: 0.0625, y: 0.054... }
```

#### Parameters

##### sequenceNum

`bigint`

The cell sequence number to convert.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the input cell. Defaults to the
  instance's current [resolution](#sequencenumtovertex2dd).

#### Returns

[`Vertex2DDCoordinate`](../interfaces/Vertex2DDCoordinate.md)

An object with `{keep, vertNum, triNum, x, y}` representing
  the vertex coordinate.

***

### sequenceNumToZ3()

> **sequenceNumToZ3**(`sequenceNum`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1750](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1750)

Convert a SEQNUM cell ID to Z3 (base-3 Central Place Indexing) coordinate.

Z3 uses base-3 digit encoding optimized for aperture 3 hexagon grids.
Each parent cell contains exactly 3 children in the hierarchy.

**Compatibility:** Z3 is **only available for aperture 3** hexagon grids.

```ts
// With aperture 3:
const z3 = dggs.sequenceNumToZ3(100n, 5);
// z3 = 1773292353277132799n
```

#### Parameters

##### sequenceNum

`bigint`

The cell sequence number to convert.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the input cell. Defaults to the
  instance's current [resolution](#sequencenumtoz3).

#### Returns

`bigint`

A BigInt representing the Z3 coordinate (INT64 format).

#### Throws

If used with an incompatible aperture (not 3) or topology.

***

### sequenceNumToZ7()

> **sequenceNumToZ7**(`sequenceNum`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1847](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1847)

Convert a SEQNUM cell ID to Z7 (base-7 Central Place Indexing) coordinate.

Z7 uses base-7 digit encoding with pure bitarithmetic operations,
optimized for aperture 7 hexagon grids. Each parent cell contains
exactly 7 children in the hierarchy.

**Compatibility:** Z7 is **only available for aperture 7** hexagon grids.

```ts
// With aperture 7:
const z7 = dggs.sequenceNumToZ7(100n, 5);
// z7 = 1153167795211468799n (displayed as hex: 0x1000000000000fff)
```

#### Parameters

##### sequenceNum

`bigint`

The cell sequence number to convert.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the input cell. Defaults to the
  instance's current [resolution](#sequencenumtoz7).

#### Returns

`bigint`

A BigInt representing the Z7 coordinate (INT64/hex format).

#### Throws

If used with an incompatible aperture (not 7) or topology.

***

### sequenceNumToZOrder()

> **sequenceNumToZOrder**(`sequenceNum`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1653](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1653)

Convert a SEQNUM cell ID to ZORDER (Z-order curve) coordinate.

ZORDER uses digit-interleaved coordinates to create a space-filling
curve index. This provides good spatial locality for range queries.

**Compatibility:** ZORDER is available for **aperture 3 and 4**
hexagon grids and (since DGGRID 9.3) **aperture 4 diamond** grids. It
is **NOT supported** for aperture 7, triangle grids (use
[sequenceNumToQuadtree](#sequencenumtoquadtree)) or aperture sequences.

```ts
// With aperture 4:
const zorder = dggs.sequenceNumToZOrder(100n, 5);
// zorder = 1168684103302643712n
```

#### Parameters

##### sequenceNum

`bigint`

The cell sequence number to convert.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution of the input cell. Defaults to the
  instance's current [resolution](#sequencenumtozorder).

#### Returns

`bigint`

A BigInt representing the Z-order coordinate.

#### Throws

If used with an incompatible aperture (7) or topology.

***

### setDggs()

> **setDggs**(`dggs?`, `resolution?`): `void`

Defined in: [webdggrid.ts:632](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L632)

Sets both the DGGS configuration and the resolution in one call.

All subsequent conversion and statistics methods will use this
configuration unless they receive an explicit `resolution` argument.

```ts
dggs.setDggs({
  poleCoordinates: { lat: 0, lng: 0 },
  azimuth: 0,
  aperture: 4,
  topology: Topology.HEXAGON,
  projection: Projection.ISEA,
}, 5);
```

#### Parameters

##### dggs?

[`IDGGSProps`](../interfaces/IDGGSProps.md) = `DEFAULT_DGGS`

The new DGGS configuration. Defaults to ISEA4H at pole (0,0).

##### resolution?

`number` = `DEFAULT_RESOLUTION`

The new resolution level. Defaults to `1`.

#### Returns

`void`

***

### setResolution()

> **setResolution**(`resolution`): `void`

Defined in: [webdggrid.ts:662](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L662)

Sets the grid resolution used by default in all conversion and
statistics methods.

```ts
dggs.setResolution(5);
const count = dggs.nCells(); // uses resolution 5
```

#### Parameters

##### resolution

`number`

The new resolution level. Must be a positive integer.

#### Returns

`void`

***

### version()

> **version**(): `string`

Defined in: [webdggrid.ts:609](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L609)

Returns the version string of the underlying DGGRID C++ library.

```ts
console.log(dggs.version()); // e.g. "9.41"
```

#### Returns

`string`

The DGGRID C++ library version string.

***

### vertex2DDToSequenceNum()

> **vertex2DDToSequenceNum**(`keep`, `vertNum`, `triNum`, `x`, `y`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1606](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1606)

Convert VERTEX2DD (icosahedral vertex) coordinates to a SEQNUM cell ID.

```ts
const seqnum = dggs.vertex2DDToSequenceNum(true, 1, 1, 0.0625, 0.054, 5);
// seqnum = 100n
```

#### Parameters

##### keep

`boolean`

Whether to keep this vertex.

##### vertNum

`number`

Vertex number (0-11 for icosahedron).

##### triNum

`number`

Triangle number on the icosahedron.

##### x

`number`

X coordinate within the triangle.

##### y

`number`

Y coordinate within the triangle.

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which to compute the cell ID. Defaults
  to the instance's current [resolution](#vertex2ddtosequencenum).

#### Returns

`bigint`

The sequence number (BigInt) of the cell containing this coordinate.

***

### z3ExtractDigits()

> **z3ExtractDigits**(`z3Value`, `resolution`): `object`

Defined in: [webdggrid.ts:2158](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2158)

Extract all digits from a Z3 index up to a given resolution.

```ts
const { quad, digits } = dggs.z3ExtractDigits(z3Value, 5);
// quad: 1, digits: [1, 0, 2, 1, 0]
```

#### Parameters

##### z3Value

`bigint`

A Z3 packed index (BigInt).

##### resolution

`number`

Number of digits to extract (1-based).

#### Returns

`object`

Object with `quad` (number) and `digits` (number array).

##### digits

> **digits**: `number`[]

##### quad

> **quad**: `number`

***

### z3GetDigit()

> **z3GetDigit**(`z3Value`, `res`): `number`

Defined in: [webdggrid.ts:2124](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2124)

Get the digit at a specific resolution level from a Z3 index.

Each digit is 2 bits wide. Valid digits are 0–2; the value 3 is the
invalid/padding marker.

```ts
const digit = dggs.z3GetDigit(z3Value, 3); // 0–2 (or 3 = invalid)
```

#### Parameters

##### z3Value

`bigint`

A Z3 packed index (BigInt).

##### res

`number`

Resolution level (1-based, 1 to 30).

#### Returns

`number`

The digit value (0–3).

***

### z3GetQuad()

> **z3GetQuad**(`z3Value`): `number`

Defined in: [webdggrid.ts:2106](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2106)

Get the quad (icosahedron face) number from a Z3 index.

```ts
const quad = dggs.z3GetQuad(z3Value); // 0–11
```

#### Parameters

##### z3Value

`bigint`

A Z3 packed index (BigInt).

#### Returns

`number`

The quad number (0–11).

***

### z3SetDigit()

> **z3SetDigit**(`z3Value`, `res`, `digit`): `bigint`

Defined in: [webdggrid.ts:2141](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2141)

Set the digit at a specific resolution level in a Z3 index.

```ts
const child = dggs.z3SetDigit(z3Value, 6, 1); // set res-6 digit to 1
```

#### Parameters

##### z3Value

`bigint`

A Z3 packed index (BigInt).

##### res

`number`

Resolution level (1-based, 1 to 30).

##### digit

`number`

The digit value to set (0–2, or 3 for invalid).

#### Returns

`bigint`

A new Z3 value with the digit replaced.

***

### z3ToSequenceNum()

> **z3ToSequenceNum**(`z3Value`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1795](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1795)

Convert a Z3 (base-3 Central Place Indexing) coordinate to a SEQNUM cell ID.

```ts
const seqnum = dggs.z3ToSequenceNum(1773292353277132799n, 5);
// seqnum = 100n
```

#### Parameters

##### z3Value

`bigint`

The Z3 coordinate value (BigInt, INT64 format).

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which to compute the cell ID. Defaults
  to the instance's current [resolution](#z3tosequencenum).

#### Returns

`bigint`

The sequence number (BigInt) corresponding to this Z3 value.

#### Throws

If used with an incompatible aperture (not 3) or topology.

***

### z7ExtractDigits()

> **z7ExtractDigits**(`z7Value`, `resolution`): `object`

Defined in: [webdggrid.ts:2087](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2087)

Extract all digits from a Z7 index up to a given resolution.

```ts
const { quad, digits } = dggs.z7ExtractDigits(z7Value, 5);
// quad: 1, digits: [2, 0, 3, 4, 1]
```

#### Parameters

##### z7Value

`bigint`

A Z7 packed index (BigInt).

##### resolution

`number`

Number of digits to extract (1-based).

#### Returns

`object`

Object with `quad` (number) and `digits` (number array).

##### digits

> **digits**: `number`[]

##### quad

> **quad**: `number`

***

### z7GetDigit()

> **z7GetDigit**(`z7Value`, `res`): `number`

Defined in: [webdggrid.ts:2051](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2051)

Get the digit at a specific resolution level from a Z7 index.

Each digit is 3 bits wide and occupies a fixed position in the 64-bit value.
Valid digits are 0–6; the value 7 is the invalid/padding marker.

```ts
const digit = dggs.z7GetDigit(z7Value, 3); // 0–6 (or 7 = invalid)
```

#### Parameters

##### z7Value

`bigint`

A Z7 packed index (BigInt).

##### res

`number`

Resolution level (1-based, 1 to 20).

#### Returns

`number`

The digit value (0–7).

***

### z7GetQuad()

> **z7GetQuad**(`z7Value`): `number`

Defined in: [webdggrid.ts:2033](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2033)

Get the quad (icosahedron face) number from a Z7 index.

The quad occupies bits 63–60 of the 64-bit packed value.

```ts
const quad = dggs.z7GetQuad(z7Value); // 0–11
```

#### Parameters

##### z7Value

`bigint`

A Z7 packed index (BigInt).

#### Returns

`number`

The quad number (0–11).

***

### z7SetDigit()

> **z7SetDigit**(`z7Value`, `res`, `digit`): `bigint`

Defined in: [webdggrid.ts:2070](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2070)

Set the digit at a specific resolution level in a Z7 index.

Returns a new Z7 value with the digit at position `res` replaced.

```ts
const child = dggs.z7SetDigit(z7Value, 6, 3); // set res-6 digit to 3
```

#### Parameters

##### z7Value

`bigint`

A Z7 packed index (BigInt).

##### res

`number`

Resolution level (1-based, 1 to 20).

##### digit

`number`

The digit value to set (0–6, or 7 for invalid).

#### Returns

`bigint`

A new Z7 value with the digit replaced.

***

### z7ToSequenceNum()

> **z7ToSequenceNum**(`z7Value`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1892](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1892)

Convert a Z7 (base-7 Central Place Indexing) coordinate to a SEQNUM cell ID.

```ts
const seqnum = dggs.z7ToSequenceNum(1153167795211468799n, 5);
// seqnum = 100n
```

#### Parameters

##### z7Value

`bigint`

The Z7 coordinate value (BigInt, INT64/hex format).

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which to compute the cell ID. Defaults
  to the instance's current [resolution](#z7tosequencenum).

#### Returns

`bigint`

The sequence number (BigInt) corresponding to this Z7 value.

#### Throws

If used with an incompatible aperture (not 7) or topology.

***

### zOrderExtractDigits()

> **zOrderExtractDigits**(`zorderValue`, `resolution`): `object`

Defined in: [webdggrid.ts:2228](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2228)

Extract all digits from a ZORDER index up to a given resolution.

```ts
const { quad, digits } = dggs.zOrderExtractDigits(zorderValue, 5);
// quad: 1, digits: [2, 0, 3, 1, 0]
```

#### Parameters

##### zorderValue

`bigint`

A ZORDER packed index (BigInt).

##### resolution

`number`

Number of digits to extract (1-based).

#### Returns

`object`

Object with `quad` (number) and `digits` (number array).

##### digits

> **digits**: `number`[]

##### quad

> **quad**: `number`

***

### zOrderGetDigit()

> **zOrderGetDigit**(`zorderValue`, `res`): `number`

Defined in: [webdggrid.ts:2194](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2194)

Get the digit at a specific resolution level from a ZORDER index.

Each digit is 2 bits wide (values 0–3).

```ts
const digit = dggs.zOrderGetDigit(zorderValue, 3); // 0–3
```

#### Parameters

##### zorderValue

`bigint`

A ZORDER packed index (BigInt).

##### res

`number`

Resolution level (1-based, 1 to 30).

#### Returns

`number`

The digit value (0–3).

***

### zOrderGetQuad()

> **zOrderGetQuad**(`zorderValue`): `number`

Defined in: [webdggrid.ts:2177](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2177)

Get the quad (icosahedron face) number from a ZORDER index.

```ts
const quad = dggs.zOrderGetQuad(zorderValue); // 0–11
```

#### Parameters

##### zorderValue

`bigint`

A ZORDER packed index (BigInt).

#### Returns

`number`

The quad number (0–11).

***

### zOrderSetDigit()

> **zOrderSetDigit**(`zorderValue`, `res`, `digit`): `bigint`

Defined in: [webdggrid.ts:2211](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L2211)

Set the digit at a specific resolution level in a ZORDER index.

```ts
const modified = dggs.zOrderSetDigit(zorderValue, 3, 2);
```

#### Parameters

##### zorderValue

`bigint`

A ZORDER packed index (BigInt).

##### res

`number`

Resolution level (1-based, 1 to 30).

##### digit

`number`

The digit value to set (0–3).

#### Returns

`bigint`

A new ZORDER value with the digit replaced.

***

### zOrderToSequenceNum()

> **zOrderToSequenceNum**(`zorderValue`, `resolution?`): `bigint`

Defined in: [webdggrid.ts:1699](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L1699)

Convert a ZORDER (Z-order curve) coordinate to a SEQNUM cell ID.

```ts
const seqnum = dggs.zOrderToSequenceNum(1168684103302643712n, 5);
// seqnum = 100n
```

#### Parameters

##### zorderValue

`bigint`

The Z-order coordinate value (BigInt).

##### resolution?

`number` = `DEFAULT_RESOLUTION`

Resolution at which to compute the cell ID. Defaults
  to the instance's current [resolution](#zordertosequencenum).

#### Returns

`bigint`

The sequence number (BigInt) corresponding to this Z-order value.

#### Throws

If used with an incompatible aperture (7) or topology.

***

### load()

> `static` **load**(): `Promise`\<*typeof* `Webdggrid`\>

Defined in: [webdggrid.ts:583](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L583)

Compiles and instantiates the DGGRID WebAssembly module.

This is the only way to construct a `Webdggrid` instance. The method is
asynchronous because WebAssembly compilation is prohibited on the main
thread for buffers larger than 4 KB.

```ts
const dggs = await Webdggrid.load();
```

::: info
In general WebAssembly compilation is disallowed on the main thread if
the buffer size is larger than 4 KB, hence forcing `load` to be
asynchronous.
:::

#### Returns

`Promise`\<*typeof* `Webdggrid`\>

A promise that resolves to a fully initialised `Webdggrid` instance.

***

### unload()

> `static` **unload**(): `void`

Defined in: [webdggrid.ts:596](https://github.com/am2222/webDggrid/blob/66505262e072e060057c2ce3faff94eb7a9e0892/src-ts/webdggrid.ts#L596)

Releases the compiled WASM instance and frees its memory.

Call this when your application no longer needs the library. After
calling `unload`, any existing `Webdggrid` instances become unusable —
you must call [load](#load) again to create a new one.

#### Returns

`void`
