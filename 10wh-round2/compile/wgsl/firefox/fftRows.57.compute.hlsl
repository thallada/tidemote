struct SeaU {
    float4 casc[2];
    float4 sys[2];
    float4 wave;
    float4 clock;
    float4 shape;
    uint4 seed;
    uint4 lay[3];
};

static const uint N = 256u;
static const uint BITS = 8u;

cbuffer sea : register(b0) { SeaU sea; }
RWByteAddressBuffer work : register(u2);
groupshared float4 line_[256];

uint bandAt(uint t, uint f)
{
    return ((t > f) ? ((t + N) - ((2u * f) + 1u)) : t);
}

float2 cmul(float2 a, float2 b)
{
    return float2(((a.x * b.x) - (a.y * b.y)), ((a.x * b.y) + (a.y * b.x)));
}

void fftLine(uint t_1)
{
    uint s = 0u;

    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e48 = s;
            s = (_e48 + 1u);
        }
        loop_init = false;
        uint _e3 = s;
        if ((_e3 < BITS)) {
        } else {
            break;
        }
        {
            GroupMemoryBarrierWithGroupSync();
            uint _e7 = s;
            uint half_ = (1u << _e7);
            uint pos = (t_1 & (half_ - 1u));
            uint _e12 = s;
            uint _e14 = s;
            uint i0_ = (((t_1 >> _e12) << (_e14 + 1u)) + pos);
            uint i1_ = (i0_ + half_);
            float a_1 = ((6.2831855 * float(pos)) / float((half_ * 2u)));
            float2 w = float2(cos(a_1), sin(a_1));
            float4 u = line_[min(uint(i0_), 255u)];
            float4 v = line_[min(uint(i1_), 255u)];
            const float2 _e37 = cmul(v.xy, w);
            const float2 _e39 = cmul(v.zw, w);
            float4 vw = float4(_e37, _e39);
            line_[min(uint(i0_), 255u)] = (u + vw);
            line_[min(uint(i1_), 255u)] = (u - vw);
        }
    }
    GroupMemoryBarrierWithGroupSync();
    return;
}

uint rev(uint i)
{
    return (reversebits(i) >> 24u);
}

[numthreads(128, 1, 1)]
void fftRows(uint3 l : SV_GroupThreadID, uint3 wg : SV_GroupID, uint local_invocation_index : SV_GroupIndex)
{
    [loop]
    for (uint zero_flat_index = local_invocation_index; zero_flat_index < 256u; zero_flat_index += 128u) {
        uint zero_index = zero_flat_index;
        line_[zero_index] = (float4)0;
    }
    GroupMemoryBarrierWithGroupSync();
    uint4 lay = sea.lay[wg.y];
    if ((wg.x > (2u * lay.z))) {
        return;
    }
    uint t_2 = l.x;
    const uint _e18 = bandAt(wg.x, lay.z);
    uint base = (((lay.x * N) + _e18) * N);
    const uint _e23 = rev(t_2);
    float4 _e28 = asfloat(work.Load4((base + t_2)*16));
    line_[min(uint(_e23), 255u)] = _e28;
    const uint _e32 = rev((t_2 + 128u));
    float4 _e39 = asfloat(work.Load4(((base + t_2) + 128u)*16));
    line_[min(uint(_e32), 255u)] = _e39;
    fftLine(t_2);
    float4 _e45 = line_[min(uint(t_2), 255u)];
    work.Store4((base + t_2)*16, asuint(_e45));
    float4 _e55 = line_[min(uint((t_2 + 128u)), 255u)];
    work.Store4(((base + t_2) + 128u)*16, asuint(_e55));
    return;
}
