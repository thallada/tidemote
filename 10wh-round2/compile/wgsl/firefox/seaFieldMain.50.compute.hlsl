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

struct Surface {
    float2 shift;
    float2 slope;
    float light;
    float height;
};

static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);

cbuffer post : register(b2) { Post post; }
Texture2DArray<float4> seaTex : register(t13);
SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState seaSamp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[14]];
RWTexture2D<float4> seaFieldW : register(u21);
RWTexture2D<float4> seaLightW : register(u22);

float4 seaTap(float2 at, float2 L, uint c, float ppu)
{
    float4 _e6 = post.seaDepth;
    float2 p_3 = (at - _e6.yz);
    if (((min(L.x, L.y) * ppu) > (1.5 * 256.0))) {
        float2 q = (((p_3 / L) * 256.0) - (0.5).xx);
        float2 i = floor(q);
        float2 f = (q - i);
        float2 f2_ = (f * f);
        float2 f3_ = (f2_ * f);
        float2 w0_ = (((((1.0).xx - (3.0 * f)) + (3.0 * f2_)) - f3_) / (6.0).xx);
        float2 w1_ = ((((4.0).xx - (6.0 * f2_)) + (3.0 * f3_)) / (6.0).xx);
        float2 w2_ = (((((1.0).xx + (3.0 * f)) + (3.0 * f2_)) - (3.0 * f3_)) / (6.0).xx);
        float2 w3_ = (f3_ / (6.0).xx);
        float2 g0_ = (w0_ + w1_);
        float2 g1_ = (w2_ + w3_);
        float2 a = (((i - (0.5).xx) + (w1_ / g0_)) / (256.0).xx);
        float2 b = (((i + (1.5).xx) + (w3_ / g1_)) / (256.0).xx);
        float4 _e85 = seaTex.SampleLevel(seaSamp, float3(a, c), 0.0);
        float4 _e94 = seaTex.SampleLevel(seaSamp, float3(float2(b.x, a.y), c), 0.0);
        float4 _e106 = seaTex.SampleLevel(seaSamp, float3(float2(a.x, b.y), c), 0.0);
        float4 _e112 = seaTex.SampleLevel(seaSamp, float3(b, c), 0.0);
        return ((((_e85 * g0_.x) + (_e94 * g1_.x)) * g0_.y) + (((_e106 * g0_.x) + (_e112 * g1_.x)) * g1_.y));
    }
    float2 g_1 = ((1.0).xx / (ppu * L));
    float4 _e132 = seaTex.SampleGrad(seaSamp, float3((p_3 / L), c), float2(g_1.x, 0.0), float2(0.0, g_1.y));
    return _e132;
}

float4 seaAt(float2 p, float ppu_1)
{
    float4 o = (0.0).xxxx;
    uint c_1 = 0u;

    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e29 = c_1;
            c_1 = (_e29 + 1u);
        }
        loop_init = false;
        uint _e7 = c_1;
        if ((_e7 < 2u)) {
        } else {
            break;
        }
        {
            uint _e12 = c_1;
            float4 L_1 = post.seaC[_e12];
            if ((L_1.w <= 0.0)) {
                continue;
            }
            uint _e19 = c_1;
            const float4 _e20 = seaTap(p, L_1.xy, _e19, ppu_1);
            float4 _e21 = o;
            o = (_e21 + float4(_e20.xy, (_e20.zw * L_1.z)));
        }
    }
    float4 _e31 = o;
    return _e31;
}

float seaHeight(float2 p_1, float ppu_2)
{
    float h = 0.0;
    uint c_2 = 0u;

    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e25 = c_2;
            c_2 = (_e25 + 1u);
        }
        loop_init_1 = false;
        uint _e6 = c_2;
        if ((_e6 < 2u)) {
        } else {
            break;
        }
        {
            uint _e11 = c_2;
            float4 L_2 = post.seaC[_e11];
            if ((L_2.w <= 0.0)) {
                continue;
            }
            float _e17 = h;
            const float4 _e20 = seaTap(p_1, L_2.xy, 2u, ppu_2);
            uint _e21 = c_2;
            h = (_e17 + _e20[min(uint(_e21), 3u)]);
        }
    }
    float _e27 = h;
    return _e27;
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

float4 seaLevel(float2 at_1, uint c_3, float lev)
{
    float4 _e5 = post.seaDepth;
    float2 p_4 = (at_1 - _e5.yz);
    float n = float((256u >> naga_f2u32(lev)));
    float4 _e15 = post.seaC[c_3];
    float2 q_1 = (((p_4 / _e15.xy) * n) - (0.5).xx);
    float2 i_1 = floor(q_1);
    float2 f_1 = (q_1 - i_1);
    float2 f2_1 = (f_1 * f_1);
    float2 f3_1 = (f2_1 * f_1);
    float2 w0_1 = (((((1.0).xx - (3.0 * f_1)) + (3.0 * f2_1)) - f3_1) / (6.0).xx);
    float2 w1_1 = ((((4.0).xx - (6.0 * f2_1)) + (3.0 * f3_1)) / (6.0).xx);
    float2 w2_1 = (((((1.0).xx + (3.0 * f_1)) + (3.0 * f2_1)) - (3.0 * f3_1)) / (6.0).xx);
    float2 w3_1 = (f3_1 / (6.0).xx);
    float2 g0_1 = (w0_1 + w1_1);
    float2 g1_1 = (w2_1 + w3_1);
    float2 a_1 = (((i_1 - (0.5).xx) + (w1_1 / g0_1)) / (n).xx);
    float2 b_1 = (((i_1 + (1.5).xx) + (w3_1 / g1_1)) / (n).xx);
    float4 _e84 = seaTex.SampleLevel(seaSamp, float3(a_1, c_3), lev);
    float4 _e92 = seaTex.SampleLevel(seaSamp, float3(float2(b_1.x, a_1.y), c_3), lev);
    float4 _e103 = seaTex.SampleLevel(seaSamp, float3(float2(a_1.x, b_1.y), c_3), lev);
    float4 _e108 = seaTex.SampleLevel(seaSamp, float3(b_1, c_3), lev);
    return ((((_e84 * g0_1.x) + (_e92 * g1_1.x)) * g0_1.y) + (((_e103 * g0_1.x) + (_e108 * g1_1.x)) * g1_1.y));
}

float4 seaLow(float2 p_2, float span)
{
    float4 o_1 = (0.0).xxxx;
    uint c_4 = 0u;

    float T = (span * 0.35);
    if ((T >= 16.5)) {
        float4 _e9 = o_1;
        return _e9;
    }
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e57 = c_4;
            c_4 = (_e57 + 1u);
        }
        loop_init_2 = false;
        uint _e13 = c_4;
        if ((_e13 < 2u)) {
        } else {
            break;
        }
        {
            uint _e18 = c_4;
            float4 L_3 = post.seaC[_e18];
            if ((L_3.w <= 0.0)) {
                continue;
            }
            float lod = max(log2(((T * 256.0) / max(L_3.x, L_3.y))), 0.0);
            if ((lod >= 6.0)) {
                continue;
            }
            float l0_ = floor(lod);
            uint _e35 = c_4;
            const float4 _e36 = seaLevel(p_2, _e35, l0_);
            uint _e37 = c_4;
            const float4 _e40 = seaLevel(p_2, _e37, (l0_ + 1.0));
            float4 t = (lerp(_e36, _e40, (lod - l0_)) * (1.0 - smoothstep((6.0 - 1.0), 6.0, lod)));
            float4 _e49 = o_1;
            o_1 = (_e49 + float4(t.xy, (t.zw * L_3.z)));
        }
    }
    float4 _e59 = o_1;
    return (_e59 * (1.0 - smoothstep(11.0, 16.5, T)));
}

Surface seaSurface(float2 wp, float ppu_3, float span_1, bool withHeight)
{
    float2 x0_ = (float2)0;
    int it = int(0);
    Surface o_2 = (Surface)0;

    const float4 _e4 = seaLow(wp, span_1);
    x0_ = wp;
    float _e10 = post.seaC[0].z;
    if ((_e10 > 0.0)) {
        uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
        bool loop_init_3 = true;
        while(true) {
            if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
            loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
            if (!loop_init_3) {
                int _e25 = it;
                it = asint(asuint(_e25) + asuint(int(1)));
            }
            loop_init_3 = false;
            int _e15 = it;
            if ((_e15 < int(2))) {
            } else {
                break;
            }
            {
                float2 _e18 = x0_;
                const float4 _e19 = seaAt(_e18, ppu_3);
                x0_ = (wp - (_e19.zw - _e4.zw));
            }
        }
    }
    float2 _e27 = x0_;
    const float4 _e28 = seaAt(_e27, ppu_3);
    float2 s = _e28.xy;
    float2 _e31 = x0_;
    const float4 _e35 = seaAt((_e31 + float2(0.4, 0.0)), ppu_3);
    float2 _e39 = x0_;
    const float4 _e43 = seaAt((_e39 + float2(0.0, 0.4)), ppu_3);
    float div = ((((_e35.x - s.x) + _e43.y) - s.y) / 0.4);
    float _e52 = post.seaHead.w;
    float focus = (1.0 + (_e52 * div));
    float _e60 = post.seaHead.y;
    float stretch = (_e60 * div);
    float _e68 = post.seaHead.y;
    o_2.shift = ((s - _e4.xy) * (_e68 * rsqrt((1.0 + ((stretch * stretch) * 4.0)))));
    float _e81 = post.seaHead.x;
    o_2.slope = (s * _e81);
    float _e88 = post.seaLook.x;
    float _e94 = post.seaLook.y;
    o_2.light = min(rsqrt(((focus * focus) + _e88)), _e94);
    if (withHeight) {
        float2 _e97 = x0_;
        const float _e98 = seaHeight(_e97, ppu_3);
        float _e102 = post.seaDepth.x;
        o_2.height = (_e98 * _e102);
    }
    Surface _e104 = o_2;
    const Surface surface = _e104;
    return surface;
}

float viewSpan()
{
    float _e3 = post.res.x;
    float _e7 = post.res.y;
    float _e11 = post.ppu;
    return (max(_e3, _e7) / _e11);
}

uint2 NagaRWDimensions2D(RWTexture2D<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(ret.x, ret.y);
    return ret.xy;
}

[numthreads(8, 8, 1)]
void seaFieldMain(uint3 g : SV_DispatchThreadID)
{
    if (any((g.xy >= NagaRWDimensions2D(seaFieldW)))) {
        return;
    }
    float2 px = ((float2(g.xy) * 4.0) + (0.5).xx);
    float2 _e15 = post.cam;
    float2 _e18 = post.res;
    float _e24 = post.ppu;
    float _e30 = post.ppu;
    const float _e31 = viewSpan();
    const Surface _e33 = seaSurface((_e15 + ((px - (_e18 * 0.5)) / (_e24).xx)), _e30, _e31, true);
    seaFieldW[g.xy] = float4(_e33.shift, _e33.slope);
    seaLightW[g.xy] = float4(_e33.light, _e33.height, 0.0, 0.0);
    return;
}
