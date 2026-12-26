import { describe, test, beforeAll, expect } from 'vitest';
import {
    Webdggrid, Topology, Projection, OrientationPreset, orientationPreset, type IDGGSProps,
} from '../../lib-esm/webdggrid';

// DGGRID 9.41 validates Z3, Z7 and ZORDER indexes and improves the ISEA and
// FULLER inverse projections. dglib's fatal errors must reach JS as readable
// exceptions, and must not break the module for later calls.

const RES = 3;
const ALL_ONES = 0xffffffffffffffffn;

const grid = (props: Partial<IDGGSProps> = {}): IDGGSProps => ({
    ...orientationPreset(OrientationPreset.ISEA),
    aperture: 4,
    topology: Topology.HEXAGON,
    projection: Projection.ISEA,
    ...props,
});

describe('DGGRID 9.41', () => {
    let dggs: Webdggrid;

    beforeAll(async () => {
        dggs = await Webdggrid.load();
    });

    test('reports version 9.41', () => {
        expect(dggs.version()).toBe('9.41');
    });

    describe('invalid hierarchical indexes are rejected with a message', () => {
        test('Z7', () => {
            dggs.setDggs(grid({ aperture: 7 }), RES);
            expect(() => dggs.z7ToSequenceNum([ALL_ONES], RES)).toThrow(/Z7 index must begin with/);
            // an index of another resolution
            const coarser = dggs.sequenceNumToZ7([5n], RES - 1);
            expect(() => dggs.z7ToSequenceNum(coarser, RES)).toThrow(/Z7 index .* invalid digit/);
            // base cell 0, digits 200: in the pentagon's deleted sub-sequence
            const skipped = (2n << 57n) | ((1n << 51n) - 1n);
            expect(() => dggs.z7ToSequenceNum([skipped], RES)).toThrow(/first nonzero digit cannot be 2/);
        });

        test('Z3', () => {
            dggs.setDggs(grid({ aperture: 3 }), RES);
            expect(() => dggs.z3ToSequenceNum([ALL_ONES], RES)).toThrow(/Z3 index must begin with/);
        });

        test('ZORDER', () => {
            dggs.setDggs(grid(), RES);
            expect(() => dggs.zOrderToSequenceNum([0xf000000000000000n], RES)).toThrow(/ZORDER index must begin with/);
            // quad 0 holds a single cell
            expect(() => dggs.zOrderToSequenceNum([0x0fffffffffffffffn], RES)).toThrow(/not a valid cell/);
            // diamond grids have no pole quads
            dggs.setDggs(grid({ topology: Topology.DIAMOND }), RES);
            expect(() => dggs.zOrderToSequenceNum([0n], RES)).toThrow(/01 through 10/);
        });

        test('QUADTREE', () => {
            dggs.setDggs(grid({ topology: Topology.TRIANGLE }), RES);
            expect(() => dggs.quadtreeToSequenceNum([ALL_ONES], RES)).toThrow(/root triangle/);
        });
    });

    test('an unsupported grid is an Error and the module stays usable', () => {
        for (let i = 0; i < 3; i++) {
            dggs.setDggs(grid({ aperture: 5 as IDGGSProps['aperture'] }), RES);
            expect(() => dggs.nCells(RES)).toThrow(/invalid aperture 5/);
        }
        dggs.setDggs(grid(), RES);
        expect(dggs.nCells(RES)).toBe(642);
        expect(dggs.geoToSequenceNum(dggs.sequenceNumToGeo([157n], RES), RES)).toEqual([157n]);
    });

    describe('out-of-range sequence numbers are rejected', () => {
        const calls: [string, (d: Webdggrid, id: bigint) => unknown][] = [
            ['sequenceNumToGeo', (d, id) => d.sequenceNumToGeo([1n, id], RES)],
            ['sequenceNumToGrid', (d, id) => d.sequenceNumToGrid([id], RES)],
            ['sequenceNumToPlane', (d, id) => d.sequenceNumToPlane([id], RES)],
            ['sequenceNumToZOrder', (d, id) => d.sequenceNumToZOrder([id], RES)],
            ['sequenceNumNeighbors', (d, id) => d.sequenceNumNeighbors([id], RES)],
            ['sequenceNumParent', (d, id) => d.sequenceNumParent([id], RES)],
            ['sequenceNumAllParents', (d, id) => d.sequenceNumAllParents([id], RES)],
            ['sequenceNumChildren', (d, id) => d.sequenceNumChildren([id], RES)],
            ['sequenceNumIndexParent', (d, id) => d.sequenceNumIndexParent([id], RES)],
            ['sequenceNumIndexChildren', (d, id) => d.sequenceNumIndexChildren([id], RES)],
            ['sequenceNumToAreaKM', (d, id) => d.sequenceNumToAreaKM([id], RES)],
        ];
        test.each(calls)('%s', (_name, call) => {
            dggs.setDggs(grid(), RES);
            expect(() => call(dggs, 0n)).toThrow(/sequence number 0 is out of range 1–642/);
            expect(() => call(dggs, 643n)).toThrow(/sequence number 643 is out of range 1–642/);
            expect(() => call(dggs, 1n)).not.toThrow();
            expect(() => call(dggs, 642n)).not.toThrow();
        });
    });

    test.each([Projection.ISEA, Projection.FULLER])('%s cell centers round-trip', (projection) => {
        for (const aperture of [3, 4, 7] as const) {
            dggs.setDggs(grid({ projection, aperture }), RES);
            const ids = Array.from({ length: dggs.nCells(RES) }, (_, i) => BigInt(i + 1));
            expect(dggs.geoToSequenceNum(dggs.sequenceNumToGeo(ids, RES), RES)).toEqual(ids);
        }
    });
});
