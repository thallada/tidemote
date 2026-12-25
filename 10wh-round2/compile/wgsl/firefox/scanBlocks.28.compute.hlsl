static const uint MAX_CELLS = 524288u;
static const uint LIVE_AT = 524289u;

ByteAddressBuffer countsP : register(t5);
RWByteAddressBuffer cellStart : register(u6);
RWByteAddressBuffer blockSums : register(u7);
groupshared uint sh[256];

[numthreads(256, 1, 1)]
void scanBlocks(uint l : SV_GroupIndex, uint3 wg : SV_GroupID)
{
    [loop]
    for (uint zero_flat_index = l; zero_flat_index < 256u; zero_flat_index += 256u) {
        uint zero_index = zero_flat_index;
        sh[zero_index] = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    uint o = 1u;
    uint t = (uint)0;

    uint g = ((wg.x * 256u) + l);
    uint _e8 = asuint(countsP.Load(g*4));
    uint _e13 = asuint(countsP.Load((MAX_CELLS + g)*4));
    uint v = (_e8 + _e13);
    uint _e23 = asuint(countsP.Load((MAX_CELLS + g)*4));
    cellStart.Store((LIVE_AT + g)*4, asuint(_e23));
    sh[min(uint(l), 255u)] = v;
    GroupMemoryBarrierWithGroupSync();
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e47 = o;
            o = (_e47 << 1u);
        }
        loop_init = false;
        uint _e28 = o;
        if ((_e28 < 256u)) {
        } else {
            break;
        }
        {
            t = 0u;
            uint _e33 = o;
            if ((l >= _e33)) {
                uint _e36 = o;
                uint _e39 = sh[min(uint((l - _e36)), 255u)];
                t = _e39;
            }
            GroupMemoryBarrierWithGroupSync();
            uint _e44 = sh[min(uint(l), 255u)];
            uint _e45 = t;
            sh[min(uint(l), 255u)] = (_e44 + _e45);
            GroupMemoryBarrierWithGroupSync();
        }
    }
    uint _e54 = sh[min(uint(l), 255u)];
    cellStart.Store(g*4, asuint((_e54 - v)));
    if ((l == 255u)) {
        uint _e63 = sh[min(uint(l), 255u)];
        blockSums.Store(wg.x*4, asuint(_e63));
        return;
    } else {
        return;
    }
}
