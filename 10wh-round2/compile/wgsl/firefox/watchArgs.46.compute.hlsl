struct WatchU {
    uint count;
    uint n;
    uint2 grid;
    uint4 ids[8];
    float4 near[32];
};

struct WatchOut {
    float4 at[32];
    uint found[32];
};

cbuffer wu : register(b0) { WatchU wu; }
RWByteAddressBuffer wout : register(u2);
RWByteAddressBuffer fallback : register(u4);

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

typedef uint ret_Constructarray3_uint_[3];
ret_Constructarray3_uint_ Constructarray3_uint_(uint arg0, uint arg1, uint arg2) {
    uint ret[3] = { arg0, arg1, arg2 };
    return ret;
}

[numthreads(1, 1, 1)]
void watchArgs()
{
    bool all_ = true;
    uint k = 0u;
    bool local = (bool)0;

    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e22 = k;
            k = (_e22 + 1u);
        }
        loop_init = false;
        uint _e4 = k;
        uint _e7 = wu.n;
        if ((_e4 < _e7)) {
        } else {
            break;
        }
        {
            bool _e9 = all_;
            if (_e9) {
                uint _e14 = k;
                uint _e16 = asuint(wout.Load(_e14*4+512));
                local = (_e16 == 1u);
            } else {
                local = false;
            }
            bool _e20 = local;
            all_ = _e20;
        }
    }
    uint _e27 = wu.count;
    bool _e33 = all_;
    {
        uint _value2[3] = Constructarray3_uint_((_e33 ? 0u : naga_div((_e27 + 255u), 256u)), 1u, 1u);
        fallback.Store(0, asuint(_value2[0]));
        fallback.Store(4, asuint(_value2[1]));
        fallback.Store(8, asuint(_value2[2]));
    }
    return;
}
