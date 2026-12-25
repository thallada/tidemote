struct Post {
    float2 res;
    float bloom;
    float specks;
    float time;
    float season;
    float tideVis;
    float ppu;
    float2 cam;
    float2 world;
    float simTime;
    float ambient;
    float optics;
    float heatVis;
    float4 tide[4];
    float4 tidePh;
    float4 waves[4];
    float4 heat;
    float4 pond;
    float4 weather;
    float4 duck;
    float4 duckB;
    float4 drops[4];
    float4 parch;
    float4 seaHead;
    float4 seaC[2];
    float4 seaLook;
    float4 seaDepth;
    float4 lamp;
    float4 lens;
    float4 tool;
    float4 toolB;
    float4 look[4];
    float4 murk;
    float4 murkB;
    float4 edgePh;
    float4 focus;
    float4 display;
};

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

static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);

SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[0]];
Texture2D<float4> src : register(t1);
cbuffer post : register(b2) { Post post; }
cbuffer rp : register(b5) { Reproj rp; }
Texture2D<float4> fieldA : register(t18);
Texture2D<float4> fieldWas : register(t31);

struct FragmentInput_fsReprojFilm {
    float2 uv_2 : LOC0;
    float4 pos : SV_Position;
};

float keepAxis(float d, float lo, float hi, float band)
{
    float e = (0.01 * band);
    float up = (0.5 * (d + sqrt(((d * d) + (e * e)))));
    float dn = (up - d);
    return ((up * smoothstep(0.0, max(band, (6.0 * up)), hi)) - (dn * smoothstep(0.0, max(band, (6.0 * dn)), lo)));
}

float2 keepInFrame(float2 d_1, float2 lo_1, float2 hi_1, float band_1)
{
    const float _e11 = keepAxis(d_1.x, max(lo_1.x, 0.0), max(hi_1.x, 0.0), band_1);
    const float _e19 = keepAxis(d_1.y, max(lo_1.y, 0.0), max(hi_1.y, 0.0), band_1);
    return float2(_e11, _e19);
}

float4 fieldAt(Texture2D<float4> t, float2 uv)
{
    float4 _e4 = t.SampleLevel(samp, uv, 0.0);
    return _e4;
}

float4 reprojLoad(int2 p, int2 lim)
{
    float4 _e7 = src.Load(int3(clamp(p, (int(0)).xx, lim), int(0)));
    return max(_e7, (0.0).xxxx);
}

float4 bilerp4_(float4 a, float4 b, float4 c, float4 d_2, float2 f)
{
    return lerp(lerp(a, b, f.x), lerp(c, d_2, f.x), f.y);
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
    float2 d_3 = float2(NagaDimensions2D(src));
    int2 lim_1 = asint(asuint(naga_f2i32(d_3)) - asuint((int(1)).xx));
    float2 p_1 = ((u * d_3) - (0.5).xx);
    int2 i0_ = naga_f2i32(floor(p_1));
    float2 f_2 = (p_1 - float2(i0_));
    const float4 _e25 = reprojLoad(i0_, lim_1);
    const float4 _e30 = reprojLoad(asint(asuint(i0_) + asuint(int2(int(1), int(0)))), lim_1);
    const float4 _e35 = reprojLoad(asint(asuint(i0_) + asuint(int2(int(0), int(1)))), lim_1);
    const float4 _e40 = reprojLoad(asint(asuint(i0_) + asuint(int2(int(1), int(1)))), lim_1);
    float4 n00_ = (_e25 / (max(1.0, _e25.w)).xxxx);
    float4 n10_ = (_e30 / (max(1.0, _e30.w)).xxxx);
    float4 n01_ = (_e35 / (max(1.0, _e35.w)).xxxx);
    float4 n11_ = (_e40 / (max(1.0, _e40.w)).xxxx);
    const float4 _e61 = bilerp4_(n00_, n10_, n01_, n11_, f_2);
    res = _e61;
    float _e65 = rp.sq;
    if ((_e65 > 0.0)) {
        const float4 _e72 = bilerp4_(sqrt(n00_), sqrt(n10_), sqrt(n01_), sqrt(n11_), f_2);
        float4 _e73 = res;
        float _e77 = rp.sq;
        res = lerp(_e73, (_e72 * _e72), _e77);
    }
    float _e81 = rp.norm;
    if ((_e81 < 1.0)) {
        const float4 _e84 = bilerp4_(_e25, _e30, _e35, _e40, f_2);
        float4 _e85 = res;
        float _e88 = rp.norm;
        res = lerp(_e84, _e85, _e88);
    }
    float4 _e90 = res;
    return _e90;
}

float2 viewBend(Texture2D<float4> f_1, float2 uv_1, float2 res_1, float ppu)
{
    const float4 _e4 = fieldAt(f_1, uv_1);
    float2 pos_1 = (uv_1 * res_1);
    const float2 _e13 = keepInFrame((_e4.xy * ppu), pos_1, (res_1 - pos_1), (0.1 * res_1.y));
    return ((_e4.zw + _e13) / res_1);
}

float4 fsReprojFilm(FragmentInput_fsReprojFilm fragmentinput_fsreprojfilm) : SV_Target0
{
    VO i = { float4(fragmentinput_fsreprojfilm.pos.xyz, 1.0 / fragmentinput_fsreprojfilm.pos.w), fragmentinput_fsreprojfilm.uv_2 };
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;

    float2 _e6 = post.res;
    float _e9 = post.ppu;
    const float2 _e10 = viewBend(fieldA, i.uv, _e6, _e9);
    float2 x = (i.uv - _e10);
    float2 _e17 = rp.scale;
    float2 _e24 = rp.shift;
    float2 was = ((((x - (0.5).xx) * _e17) + (0.5).xx) + _e24);
    float2 _e32 = rp.scale;
    float2 _e39 = rp.shift;
    float _e44 = rp.p1_;
    float _e47 = rp.p2_;
    float _e51 = rp.p0_;
    const float2 _e52 = viewBend(fieldWas, was, float2(_e44, _e47), _e51);
    float2 _e57 = post.res;
    float _e60 = post.ppu;
    const float2 _e61 = viewBend(fieldA, x, _e57, _e60);
    float2 _e64 = rp.scale;
    float2 u_1 = ((((((i.uv - (0.5).xx) * _e32) + (0.5).xx) + _e39) + _e52) - (_e61 * _e64));
    if (!((u_1.x < 0.0))) {
        local = (u_1.y < 0.0);
    } else {
        local = true;
    }
    bool _e77 = local;
    if (!(_e77)) {
        local_1 = (u_1.x > 1.0);
    } else {
        local_1 = true;
    }
    bool _e85 = local_1;
    if (!(_e85)) {
        local_2 = (u_1.y > 1.0);
    } else {
        local_2 = true;
    }
    bool _e93 = local_2;
    if (_e93) {
        return (0.0).xxxx;
    }
    const float4 _e96 = reprojTap(u_1);
    float _e99 = rp.k;
    return (_e96 * _e99);
}
