struct Cull {
    uint2 first;
    uint2 count;
    uint2 grid;
    uint2 pad;
};

cbuffer cull : register(b0) { Cull cull; }
ByteAddressBuffer cellStart : register(t1);
RWByteAddressBuffer segs : register(u2);
RWByteAddressBuffer args : register(u3);
groupshared uint sums[256];

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

typedef uint ret_Constructarray15_uint_[15];
ret_Constructarray15_uint_ Constructarray15_uint_(uint arg0, uint arg1, uint arg2, uint arg3, uint arg4, uint arg5, uint arg6, uint arg7, uint arg8, uint arg9, uint arg10, uint arg11, uint arg12, uint arg13, uint arg14) {
    uint ret[15] = { arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11, arg12, arg13, arg14 };
    return ret;
}

[numthreads(256, 1, 1)]
void cullRows(uint l : SV_GroupIndex)
{
    [loop]
    for (uint zero_flat_index = l; zero_flat_index < 256u; zero_flat_index += 256u) {
        uint zero_index = zero_flat_index;
        sums[zero_index] = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    uint at[8] = (uint[8])0;
    uint len[8] = (uint[8])0;
    uint sum = 0u;
    uint k = 0u;
    uint a = (uint)0;
    uint b = (uint)0;
    uint x0_ = (uint)0;
    uint x1_ = (uint)0;
    bool local = (bool)0;
    uint o = 1u;
    uint t = (uint)0;
    uint before = (uint)0;
    uint k_1 = 0u;

    uint _e4 = cull.first.x;
    uint _e8 = cull.count.x;
    uint _e13 = cull.grid.x;
    bool wraps = ((_e4 + _e8) > _e13);
    uint per = (wraps ? 2u : 1u);
    uint _e21 = cull.count.y;
    uint n = min((_e21 * per), 2047u);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e125 = k;
            k = (_e125 + 1u);
        }
        loop_init = false;
        uint _e31 = k;
        if ((_e31 < 8u)) {
        } else {
            break;
        }
        {
            uint _e36 = k;
            uint s = ((l * 8u) + _e36);
            a = 0u;
            b = 0u;
            if ((s < n)) {
                uint _e46 = cull.first.y;
                uint _e52 = cull.grid.y;
                uint _e57 = cull.grid.x;
                uint row = (naga_mod((_e46 + naga_div(s, per)), _e52) * _e57);
                uint _e62 = cull.first.x;
                x0_ = _e62;
                uint _e67 = cull.first.x;
                uint _e71 = cull.count.x;
                uint _e76 = cull.grid.x;
                x1_ = min((_e67 + _e71), _e76);
                if (wraps) {
                    local = (naga_mod(s, per) == 1u);
                } else {
                    local = false;
                }
                bool _e85 = local;
                if (_e85) {
                    x0_ = 0u;
                    uint _e90 = cull.first.x;
                    uint _e94 = cull.count.x;
                    uint _e99 = cull.grid.x;
                    x1_ = ((_e90 + _e94) - _e99);
                }
                uint _e102 = x0_;
                uint _e105 = asuint(cellStart.Load((row + _e102)*4));
                a = _e105;
                uint _e107 = x1_;
                uint _e110 = asuint(cellStart.Load((row + _e107)*4));
                b = _e110;
            }
            uint _e111 = k;
            uint _e113 = a;
            at[min(uint(_e111), 7u)] = _e113;
            uint _e114 = k;
            uint _e116 = b;
            uint _e117 = a;
            len[min(uint(_e114), 7u)] = (_e116 - _e117);
            uint _e119 = sum;
            uint _e120 = b;
            uint _e121 = a;
            sum = (_e119 + (_e120 - _e121));
        }
    }
    uint _e129 = sum;
    sums[min(uint(l), 255u)] = _e129;
    GroupMemoryBarrierWithGroupSync();
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e151 = o;
            o = (_e151 << 1u);
        }
        loop_init_1 = false;
        uint _e132 = o;
        if ((_e132 < 256u)) {
        } else {
            break;
        }
        {
            t = 0u;
            uint _e137 = o;
            if ((l >= _e137)) {
                uint _e140 = o;
                uint _e143 = sums[min(uint((l - _e140)), 255u)];
                t = _e143;
            }
            GroupMemoryBarrierWithGroupSync();
            uint _e148 = sums[min(uint(l), 255u)];
            uint _e149 = t;
            sums[min(uint(l), 255u)] = (_e148 + _e149);
            GroupMemoryBarrierWithGroupSync();
        }
    }
    uint _e156 = sums[min(uint(l), 255u)];
    uint _e157 = sum;
    before = (_e156 - _e157);
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e185 = k_1;
            k_1 = (_e185 + 1u);
        }
        loop_init_2 = false;
        uint _e162 = k_1;
        if ((_e162 < 8u)) {
        } else {
            break;
        }
        {
            uint _e167 = k_1;
            uint s_1 = ((l * 8u) + _e167);
            if ((s_1 < n)) {
                uint _e174 = k_1;
                uint _e176 = at[min(uint(_e174), 7u)];
                uint _e177 = before;
                segs.Store2((1u + s_1)*8, asuint(uint2(_e176, _e177)));
            }
            uint _e179 = before;
            uint _e180 = k_1;
            uint _e182 = len[min(uint(_e180), 7u)];
            before = (_e179 + _e182);
        }
    }
    if ((l == 255u)) {
        uint total = sums[255];
        segs.Store2(0, asuint(uint2(n, total)));
        {
            uint _value3[15] = Constructarray15_uint_(4u, total, 0u, 0u, 4u, total, 0u, 0u, 30u, total, 0u, 0u, naga_div((total + 255u), 256u), 1u, 1u);
            args.Store(0, asuint(_value3[0]));
            args.Store(4, asuint(_value3[1]));
            args.Store(8, asuint(_value3[2]));
            args.Store(12, asuint(_value3[3]));
            args.Store(16, asuint(_value3[4]));
            args.Store(20, asuint(_value3[5]));
            args.Store(24, asuint(_value3[6]));
            args.Store(28, asuint(_value3[7]));
            args.Store(32, asuint(_value3[8]));
            args.Store(36, asuint(_value3[9]));
            args.Store(40, asuint(_value3[10]));
            args.Store(44, asuint(_value3[11]));
            args.Store(48, asuint(_value3[12]));
            args.Store(52, asuint(_value3[13]));
            args.Store(56, asuint(_value3[14]));
        }
        return;
    } else {
        return;
    }
}
