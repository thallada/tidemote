static const uint MAX_CELLS = 524288u;
static const uint SUMS_PER = 8u;

RWByteAddressBuffer cellStart : register(u6);
RWByteAddressBuffer blockSums : register(u7);
groupshared uint sh[256];

[numthreads(256, 1, 1)]
void scanSums(uint l : SV_GroupIndex)
{
    [loop]
    for (uint zero_flat_index = l; zero_flat_index < 256u; zero_flat_index += 256u) {
        uint zero_index = zero_flat_index;
        sh[zero_index] = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    uint s = 0u;
    uint k = 0u;
    uint o = 1u;
    uint t = (uint)0;
    uint ex = (uint)0;
    uint k_1 = 0u;

    uint b = (l * SUMS_PER);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e18 = k;
            k = (_e18 + 1u);
        }
        loop_init = false;
        uint _e7 = k;
        if ((_e7 < SUMS_PER)) {
        } else {
            break;
        }
        {
            uint _e10 = s;
            uint _e12 = k;
            uint _e15 = asuint(blockSums.Load((b + _e12)*4));
            s = (_e10 + _e15);
        }
    }
    uint _e22 = s;
    sh[min(uint(l), 255u)] = _e22;
    GroupMemoryBarrierWithGroupSync();
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e44 = o;
            o = (_e44 << 1u);
        }
        loop_init_1 = false;
        uint _e25 = o;
        if ((_e25 < 256u)) {
        } else {
            break;
        }
        {
            t = 0u;
            uint _e30 = o;
            if ((l >= _e30)) {
                uint _e33 = o;
                uint _e36 = sh[min(uint((l - _e33)), 255u)];
                t = _e36;
            }
            GroupMemoryBarrierWithGroupSync();
            uint _e41 = sh[min(uint(l), 255u)];
            uint _e42 = t;
            sh[min(uint(l), 255u)] = (_e41 + _e42);
            GroupMemoryBarrierWithGroupSync();
        }
    }
    uint _e49 = sh[min(uint(l), 255u)];
    uint _e50 = s;
    ex = (_e49 - _e50);
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e71 = k_1;
            k_1 = (_e71 + 1u);
        }
        loop_init_2 = false;
        uint _e55 = k_1;
        if ((_e55 < SUMS_PER)) {
        } else {
            break;
        }
        {
            uint _e59 = k_1;
            uint a = asuint(blockSums.Load((b + _e59)*4));
            uint _e64 = k_1;
            uint _e67 = ex;
            blockSums.Store((b + _e64)*4, asuint(_e67));
            uint _e68 = ex;
            ex = (_e68 + a);
        }
    }
    if ((l == 255u)) {
        uint _e79 = sh[255];
        cellStart.Store(2097152, asuint(_e79));
        return;
    } else {
        return;
    }
}
