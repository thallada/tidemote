struct Reproj {
    float2 scale;
    float2 shift;
    float k;
    float p0_;
    float p1_;
    float p2_;
    float norm;
    float sq;
    float q1_;
    float q2_;
};

struct VO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[0]];
Texture2D<float4> src : register(t1);
cbuffer rp : register(b5) { Reproj rp; }

struct FragmentInput_fsReproj {
    float2 uv : LOC0;
    float4 pos : SV_Position;
};

float4 reprojLoad(int2 p, int2 lim)
{
    float4 _e7 = src.Load(int3(clamp(p, (int(0)).xx, lim), int(0)));
    return max(_e7, (0.0).xxxx);
}

float4 bilerp4_(float4 a, float4 b, float4 c, float4 d, float2 f)
{
    return lerp(lerp(a, b, f.x), lerp(c, d, f.x), f.y);
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint2 NagaDimensions2D(Texture2D<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(0, ret.x, ret.y, ret.z);
    return ret.xy;
}

float4 reprojTap(float2 u)
{
    float4 res = (float4)0;

    float _e3 = rp.norm;
    if ((_e3 <= 0.0)) {
        float4 _e9 = src.SampleLevel(samp, u, 0.0);
        return _e9;
    }
    float2 d_1 = float2(NagaDimensions2D(src));
    int2 lim_1 = asint(asuint(naga_f2i32(d_1)) - asuint((int(1)).xx));
    float2 p_1 = ((u * d_1) - (0.5).xx);
    int2 i0_ = naga_f2i32(floor(p_1));
    float2 f_1 = (p_1 - float2(i0_));
    const float4 _e25 = reprojLoad(i0_, lim_1);
    const float4 _e30 = reprojLoad(asint(asuint(i0_) + asuint(int2(int(1), int(0)))), lim_1);
    const float4 _e35 = reprojLoad(asint(asuint(i0_) + asuint(int2(int(0), int(1)))), lim_1);
    const float4 _e40 = reprojLoad(asint(asuint(i0_) + asuint(int2(int(1), int(1)))), lim_1);
    float4 n00_ = (_e25 / (max(1.0, _e25.w)).xxxx);
    float4 n10_ = (_e30 / (max(1.0, _e30.w)).xxxx);
    float4 n01_ = (_e35 / (max(1.0, _e35.w)).xxxx);
    float4 n11_ = (_e40 / (max(1.0, _e40.w)).xxxx);
    const float4 _e61 = bilerp4_(n00_, n10_, n01_, n11_, f_1);
    res = _e61;
    float _e65 = rp.sq;
    if ((_e65 > 0.0)) {
        const float4 _e72 = bilerp4_(sqrt(n00_), sqrt(n10_), sqrt(n01_), sqrt(n11_), f_1);
        float4 _e73 = res;
        float _e77 = rp.sq;
        res = lerp(_e73, (_e72 * _e72), _e77);
    }
    float _e81 = rp.norm;
    if ((_e81 < 1.0)) {
        const float4 _e84 = bilerp4_(_e25, _e30, _e35, _e40, f_1);
        float4 _e85 = res;
        float _e88 = rp.norm;
        res = lerp(_e84, _e85, _e88);
    }
    float4 _e90 = res;
    return _e90;
}

float4 fsReproj(FragmentInput_fsReproj fragmentinput_fsreproj) : SV_Target0
{
    VO i = { float4(fragmentinput_fsreproj.pos.xyz, 1.0 / fragmentinput_fsreproj.pos.w), fragmentinput_fsreproj.uv };
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;

    float2 _e7 = rp.scale;
    float2 _e14 = rp.shift;
    float2 u_1 = ((((i.uv - (0.5).xx) * _e7) + (0.5).xx) + _e14);
    if (!((u_1.x < 0.0))) {
        local = (u_1.y < 0.0);
    } else {
        local = true;
    }
    bool _e26 = local;
    if (!(_e26)) {
        local_1 = (u_1.x > 1.0);
    } else {
        local_1 = true;
    }
    bool _e34 = local_1;
    if (!(_e34)) {
        local_2 = (u_1.y > 1.0);
    } else {
        local_2 = true;
    }
    bool _e42 = local_2;
    if (_e42) {
        return (0.0).xxxx;
    }
    const float4 _e45 = reprojTap(u_1);
    float _e48 = rp.k;
    return (_e45 * _e48);
}
