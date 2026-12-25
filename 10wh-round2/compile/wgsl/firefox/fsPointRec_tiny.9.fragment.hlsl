struct Particle {
    float2 pos;
    float2 vel;
    uint kind;
    float energy;
    float age;
    uint id;
    uint col;
    uint info;
};

struct Genome {
    uint4 sig[3];
    uint4 dev;
    float radius;
    float beta;
    float force;
    float drag;
    float metab;
    float lifespan;
    float reproE;
    float share;
    float dGlint;
    float dHusk;
    float dFlesh;
    float mutRate;
    float hue;
    float sat;
    float lum;
    float size;
    float shape;
    float pulse;
    float roleHue;
    float advect;
    float swim;
    float align;
    float photo;
    uint col;
    uint parent;
    uint serial;
    float born;
    uint depth;
    float adhesion;
    float calcify;
    float topt;
    float tol;
    float4 beat;
    float4 tail;
};

struct View {
    float2 cam;
    float2 world;
    float2 res;
    float ppu;
    float pointSize;
    float pointGain;
    float lineGain;
    float linkR;
    float time;
    uint selId;
    float matterGain;
    uint focusOn;
    uint roleMask;
    uint stateMode;
    float mute;
    uint memberKind;
    uint memberN;
    uint detail;
    uint culled;
    float splat;
    float tightFrom;
    float level;
    uint flags;
    float interiorFrom;
    float tightSpan;
    float4 tide[4];
    float4 tidePh;
    float4 sun;
    float4 lamp;
    float4 crumble[4];
    float bond;
    uint jellyStamp;
    uint jellyCols;
    uint wraps;
    float4 needle;
    float simT;
    float shownLag;
    float anim;
    float simRec;
};

struct CellOutline {
    float sd;
    int _pad1_0;
    float2 q;
};

struct PointRec {
    float4 quad;
    float4 colPad;
    float4 geom;
    float4 morph;
    float4 squash;
    float4 jelly;
    float4 tile;
    float4 neck;
    float4 fx;
    uint4 bonds0_;
    uint4 bonds1_;
    uint4 contacts0_;
    uint4 contacts1_;
};

struct PO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    float3 col : LOC1;
    nointerpolation uint shape : LOC2;
    nointerpolation uint index : LOC3;
    nointerpolation float4 geom : LOC4;
    nointerpolation float4 morph : LOC5;
    nointerpolation uint3 bondOffset : LOC6;
    nointerpolation uint3 bondFrame : LOC7;
    nointerpolation uint2 bondSeeds : LOC8;
    nointerpolation uint3 contact : LOC9;
    nointerpolation uint3 contact2_ : LOC11;
    nointerpolation float4 squash : LOC12;
    nointerpolation float4 jelly : LOC10;
    nointerpolation float4 tile : LOC13;
    nointerpolation float4 neck : LOC14;
    nointerpolation float4 fx : LOC15;
};

struct RecPO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    nointerpolation uint rec : LOC1;
};

struct PointOut {
    float4 all_ : SV_Target0;
    float4 live : SV_Target1;
};

struct PolyForm {
    uint n;
    float r0_;
    float jit;
    float spread;
    float stretch;
};

static const float2 TO_LIGHT = float2(-0.633, -0.774);
static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint SHAPE_TILE = 64u;
static const uint SHAPE_COLS = 32u;
static const uint CRUMB_REEF = 16u;
static const uint CRUMB_N = 6u;
static const float3 GRAIN_COOL = float3(0.86, 1.01, 1.22);
static const float3 GRAIN_WARM = float3(1.15, 0.98, 0.75);
static const bool INTERIOR = false;
static const bool NECKS = false;
static const uint DETAIL_TIER = 0u;
static const bool SPECIAL_FX = false;
static const bool BITE_FX = false;
static const uint ARCH_MODE = 3u;
static const bool SHAPE_ATLAS = true;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
Texture2D<float4> shapeTex : register(t21);
SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState shapeSamp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[22]];
Texture2D<uint4> shapePlans : register(t23);
Texture2D<float4> noiseTex : register(t29);
static const SamplerState noiseSamp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[30]];
ByteAddressBuffer pointRecR : register(t39);
static float cellHairs = (float)0;

struct FragmentInput_fsPointRec {
    float2 uv_3 : LOC0;
    nointerpolation uint rec : LOC1;
    float4 pos : SV_Position;
};

float sqr(float x)
{
    return (x * x);
}

float atan2z(float y, float x_1)
{
    bool local = (bool)0;

    if ((x_1 == 0.0)) {
        local = (y == 0.0);
    } else {
        local = false;
    }
    bool _e10 = local;
    return (_e10 ? 0.0 : atan2(y, x_1));
}

float2 dirz(float2 v)
{
    return ((dot(v, v) > 1e-20) ? normalize(v) : float2(1.0, 0.0));
}

uint pcgHash(uint v_1)
{
    uint s_18 = ((v_1 * 747796405u) + 2891336453u);
    uint w_1 = (((s_18 >> ((s_18 >> 28u) + 4u)) ^ s_18) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
}

float lampOf(float2 wp, float4 lamp, float2 world)
{
    float2 d = (float2)0;

    if ((lamp.w == 0.0)) {
        return 0.0;
    }
    d = (wp - lamp.xy);
    float2 _e10 = d;
    float2 _e11 = d;
    d = (_e10 - (world * round((_e11 / world))));
    float2 _e21 = d;
    return (lamp.w * (1.0 - smoothstep((0.94 * lamp.z), lamp.z, length(_e21))));
}

float withLamp(float l, float b)
{
    return ((b > 0.0) ? (l + b) : (l * (1.0 + b)));
}

float litR(float l_1, float ambient)
{
    return (log((max(l_1, 0.0001) / ambient)) / 1.4816046);
}

float tideAt(float2 p, float2 world_1, float t, float4 w[4], float4 ph)
{
    float s = 0.0;
    float n = 0.0;
    uint k = 0u;

    float2 u_2 = ((p / world_1) * 6.2831855);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e49 = k;
            k = (_e49 + 1u);
        }
        loop_init = false;
        uint _e14 = k;
        if ((_e14 < 4u)) {
        } else {
            break;
        }
        {
            float _e17 = s;
            uint _e18 = k;
            uint _e21 = k;
            uint _e26 = k;
            uint _e32 = k;
            uint _e37 = k;
            s = (_e17 + (w[min(uint(_e18), 3u)].w * sin(((((w[min(uint(_e21), 3u)].x * u_2.x) + (w[min(uint(_e26), 3u)].y * u_2.y)) + (w[min(uint(_e32), 3u)].z * t)) + ph[min(uint(_e37), 3u)]))));
            float _e43 = n;
            uint _e44 = k;
            n = (_e43 + w[min(uint(_e44), 3u)].w);
        }
    }
    float _e51 = s;
    float _e54 = n;
    return smoothstep(0.35, 1.9, ((_e51 * 2.7) / max(_e54, 0.001)));
}

float cellTempo(uint id_1)
{
    const float _e3 = renderHash((id_1 ^ 1367130551u));
    return (0.72 + (0.84 * ((0.5 * _e3) + ((0.5 * _e3) * _e3))));
}

bool small()
{
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;

    if (true) {
        local_1 = true;
    } else {
        local_1 = false;
    }
    bool _e9 = local_1;
    if (!(_e9)) {
        local_2 = true;
    } else {
        local_2 = true;
    }
    bool _e18 = local_2;
    return _e18;
}

bool allowMatter()
{
    bool local_3 = (bool)0;

    if (false) {
        local_3 = SPECIAL_FX;
    } else {
        local_3 = true;
    }
    bool _e9 = local_3;
    return _e9;
}

float detailLOD(float radius)
{
    uint _e6 = view.detail;
    return (smoothstep(2.8, 6.0, radius) * float(_e6));
}

float interiorLOD(float radius_1)
{
    return smoothstep(5.5, 16.0, radius_1);
}

float fineLOD(float radius_2)
{
    return smoothstep(30.0, 65.0, radius_2);
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float cellGrain(float2 v_2, uint id_2)
{
    int2 c_6 = naga_f2i32(floor(v_2));
    float2 t_3 = frac(v_2);
    float2 w_2 = ((t_3 * t_3) * ((3.0).xx - (2.0 * t_3)));
    uint x_6 = (asuint(c_6.x) * 1597334677u);
    uint y_1 = (asuint(c_6.y) * 3812015801u);
    const float _e22 = renderHash(((x_6 ^ y_1) ^ id_2));
    const float _e27 = renderHash((((x_6 + 1597334677u) ^ y_1) ^ id_2));
    float a_5 = lerp(_e22, _e27, w_2.x);
    const float _e34 = renderHash(((x_6 ^ (y_1 + 3812015801u)) ^ id_2));
    const float _e41 = renderHash((((x_6 + 1597334677u) ^ (y_1 + 3812015801u)) ^ id_2));
    float b_5 = lerp(_e34, _e41, w_2.x);
    return ((lerp(a_5, b_5, w_2.y) * 2.0) - 1.0);
}

float spriteFalloff(float2 uv, uint shape)
{
    float d2_ = dot(uv, uv);
    if ((d2_ >= 1.0)) {
        return 0.0;
    }
    if ((shape < 12u)) {
        float t_4 = max(0.0, (1.0 - (d2_ / 0.7225)));
        return ((t_4 * t_4) / 0.7225);
    }
    switch(shape) {
        case 12u: {
            float t_5 = ((sqrt(d2_) - 0.62) / 0.2);
            return exp((-(t_5) * t_5));
        }
        case 13u: {
            float2 a_6 = abs(uv);
            float t_6 = max(0.0, ((1.0 - ((a_6.x * a_6.y) * 40.0)) - (d2_ * 0.7)));
            return ((t_6 * t_6) * (1.0 - d2_));
        }
        default: {
            float t_7 = (1.0 - d2_);
            return (t_7 * t_7);
        }
    }
}

float spriteMean(uint shape_1)
{
    switch(shape_1) {
        case 12u: {
            return 0.4369;
        }
        case 13u: {
            return 0.0391;
        }
        default: {
            return 0.33333;
        }
    }
}

float polygonRadius(float a, float sides, float roundness)
{
    float sector = (6.2831855 / sides);
    float th = (a - (sector * floor(((a / sector) + 0.5))));
    return lerp((cos((sector * 0.5)) / cos(th)), 1.0, roundness);
}

float2 localPoint(float2 v_3, float2 dir)
{
    return float2(dot(v_3, dir), dot(v_3, float2(-(dir.y), dir.x)));
}

float smin(float a_1, float b_1, float k_1)
{
    float h = (max((k_1 - abs((a_1 - b_1))), 0.0) / max(k_1, 1e-5));
    return (min(a_1, b_1) - (((h * h) * k_1) * 0.25));
}

float smax(float a_2, float b_2, float k_2)
{
    const float _e5 = smin(-(a_2), -(b_2), k_2);
    return -(_e5);
}

float sdSeg(float2 p_1, float2 a_3, float2 b_3)
{
    float2 pa = (p_1 - a_3);
    float2 ba = (b_3 - a_3);
    float h_1 = clamp((dot(pa, ba) / max(dot(ba, ba), 1e-6)), 0.0, 1.0);
    return length((pa - (ba * h_1)));
}

float facetSD(float2 q, float radius_3, float sides_1, float rounding, float calcify)
{
    float c_7 = smoothstep(0.35, 0.92, calcify);
    if ((c_7 < 0.01)) {
        return (length(q) - radius_3);
    }
    const float _e14 = atan2z(q.y, q.x);
    float meanR = lerp((0.5 + (0.5 * cos((6.2831855 / (2.0 * sides_1))))), 1.0, rounding);
    const float _e34 = polygonRadius((_e14 + (0.14 * sin(((_e14 * 3.0) + 1.7)))), sides_1, rounding);
    float r_2 = lerp(1.0, (_e34 / max(meanR, 0.6)), c_7);
    return (length(q) - (radius_3 * r_2));
}

float loboseSD(float2 q_1, float2 s_1, float time, float calcify_1)
{
    const float _e6 = atan2z(q_1.y, q_1.x);
    float lobes = (3.0 + floor((s_1.x * 3.0)));
    float ph_1 = ((s_1.y * 6.2831855) + (time * 0.23));
    float w1_ = (0.13 * sin(((_e6 * lobes) + ph_1)));
    float w2_ = (0.065 * cos((((_e6 * (lobes - 1.0)) - (ph_1 * 0.7)) + 0.8)));
    float w3_ = (0.032 * sin(((_e6 * (lobes + 2.0)) + (s_1.x * 5.0))));
    float edge_1 = (((0.72 + w1_) + w2_) + w3_);
    const float _e56 = facetSD(q_1, edge_1, (8.0 + floor((s_1.y * 3.0))), 0.55, calcify_1);
    return _e56;
}

float radiateSD(float2 q_2, float2 s_2, bool filose, float calcify_2)
{
    const float _e6 = atan2z(q_2.y, q_2.x);
    float r_3 = length(q_2);
    float arms = (filose ? (5.0 + floor((s_2.x * 3.0))) : (3.0 + floor((s_2.x * 2.0))));
    float bend_1 = ((0.28 * sin(((r_3 * 3.8) + (s_2.y * 5.0)))) + (0.14 * sin(((_e6 * 2.0) + s_2.y))));
    float c_8 = max(0.0, cos(((_e6 * arms) + bend_1)));
    float lobe = (filose ? pow(c_8, 3.2) : pow(c_8, 1.9));
    float core = (filose ? 0.36 : 0.39);
    float reach = ((filose ? 0.5 : 0.47) + (0.055 * sin(((_e6 * 3.0) + (s_2.x * 6.2831855)))));
    float armSD = ((r_3 - (core + (reach * lobe))) * (filose ? 0.68 : 0.76));
    const float _e75 = facetSD(q_2, (core + 0.06), 9.0, 0.55, calcify_2);
    const float _e79 = smin(_e75, armSD, (filose ? 0.12 : 0.16));
    return _e79;
}

float desmidSD(float2 q_3, float2 s_3, float calcify_3)
{
    float side = ((q_3.x > 0.0) ? 1.0 : -1.0);
    float2 v_6 = (q_3 - float2((side * 0.4), (0.025 * side)));
    const float _e17 = atan2z(v_6.y, v_6.x);
    float nScallop = (4.0 + floor((s_3.x * 3.0)));
    float edge_2 = (0.41 + (0.055 * cos(((_e17 * nScallop) + ((side * s_3.y) * 1.5)))));
    const float _e41 = facetSD((v_6 * float2(1.08, 0.9)), edge_2, 8.0, 0.45, calcify_3);
    const float _e48 = sdSeg(q_3, float2(-0.34, 0.0), float2(0.34, 0.0));
    float isthmus = (_e48 - 0.15);
    const float _e52 = smin(_e41, isthmus, 0.12);
    return _e52;
}

float hornSD(float2 q_4, float2 s_4, float calcify_4)
{
    const float _e10 = facetSD((q_4 * float2(1.22, 0.92)), 0.59, 6.0, 0.48, calcify_4);
    const float _e29 = sdSeg((q_4 - float2(0.0, ((0.05 * q_4.x) * q_4.x))), float2(0.08, 0.18), float2((0.2 + (s_4.y * 0.1)), 0.7));
    float h1_ = ((_e29 - lerp(0.14, 0.042, clamp(((q_4.y - 0.16) / 0.56), 0.0, 1.0))) * 2.2);
    const float _e62 = sdSeg((q_4 + float2(((0.04 * q_4.y) * q_4.y), 0.0)), float2(-0.08, -0.16), float2((-0.3 - (s_4.x * 0.08)), -0.68));
    float h2_ = ((_e62 - lerp(0.13, 0.04, clamp(((-(q_4.y) - 0.14) / 0.56), 0.0, 1.0))) * 2.2);
    const float _e79 = smin(h1_, h2_, 0.12);
    const float _e81 = smin(_e10, _e79, 0.14);
    return _e81;
}

float spindleSD(float2 q_5, float2 s_5, float calcify_5)
{
    float curve = ((0.14 * sin(((q_5.x * 3.0) + (s_5.y * 3.0)))) + (((s_5.x - 0.5) * 0.14) * (1.0 - (q_5.x * q_5.x))));
    float2 v_7 = float2(q_5.x, (q_5.y + curve));
    float u_3 = clamp((v_7.x / 0.9), -1.0, 1.0);
    float r_4 = (((0.37 * pow(max(0.0, (1.0 - (u_3 * u_3))), 0.58)) * (1.0 + (0.12 * u_3))) + 0.03);
    const float _e57 = sdSeg(v_7, float2(-0.86, 0.0), float2(0.86, 0.0));
    float d_1 = (_e57 - r_4);
    return (d_1 * 0.85);
}

float slipperSD(float2 q_6, float2 s_6, float calcify_6)
{
    float2 v_8 = float2(q_6.x, ((q_6.y + (0.11 * q_6.x)) + (0.055 * sin(((q_6.x * 4.5) + s_6.y)))));
    const float _e30 = facetSD((v_8 * float2(0.82, 1.36)), (0.72 - (0.065 * q_6.x)), 10.0, 0.6, calcify_6);
    float mouth = (length(((v_8 - float2(0.08, 0.44)) * float2(0.95, 1.55))) - 0.24);
    const float _e44 = smax(_e30, -(mouth), 0.11);
    return _e44;
}

float spiralSD(float2 q_7, float2 s_7, float calcify_7)
{
    float sd = 10.0;
    uint j = 0u;

    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e40 = j;
            j = (_e40 + 1u);
        }
        loop_init_1 = false;
        uint _e7 = j;
        if ((_e7 < 6u)) {
        } else {
            break;
        }
        {
            uint _e10 = j;
            float t_8 = (float(_e10) / 5.0);
            float a_7 = ((t_8 * 5.2) + (s_7.y * 0.7));
            float2 c_9 = (float2(cos(a_7), sin(a_7)) * (0.11 + (t_8 * 0.36)));
            const float _e35 = facetSD((q_7 - c_9), (0.2 + (t_8 * 0.23)), 8.0, 0.5, calcify_7);
            float _e36 = sd;
            const float _e38 = smin(_e36, _e35, 0.075);
            sd = _e38;
        }
    }
    float _e42 = sd;
    return _e42;
}

float vacuolateSD(float2 q_8, float2 s_8, float calcify_8)
{
    const float _e5 = atan2z(q_8.y, q_8.x);
    const float _e27 = facetSD(q_8, ((0.79 + (0.05 * sin(((_e5 * 4.0) + (s_8.y * 5.0))))) + (0.03 * cos(((_e5 * 3.0) - 0.7)))), 9.0, 0.5, calcify_8);
    float2 center_1 = float2((0.15 + (s_8.x * 0.26)), 0.08);
    float hole_1 = (length(((q_8 - center_1) * float2(1.0, 1.1))) - (0.33 + (s_8.x * 0.09)));
    const float _e49 = smax(_e27, -(hole_1), 0.085);
    return _e49;
}

float bellSD(float2 q_9, float2 s_9, float calcify_9)
{
    float2 v_9 = (q_9 - float2(0.22, 0.02));
    float u_4 = clamp(((v_9.x + 0.42) / 0.8), 0.0, 1.0);
    float cupW = ((0.14 + (0.34 * smoothstep(0.0, 0.82, u_4))) + (0.06 * smoothstep(0.75, 1.0, u_4)));
    const float _e34 = sdSeg(v_9, float2(-0.36, 0.0), float2(0.32, 0.0));
    float cup = (_e34 - cupW);
    float disc = (length(((v_9 - float2(0.56, 0.0)) * float2(1.2, 0.95))) - 0.26);
    const float _e49 = smax(cup, -(disc), 0.1);
    float2 sv = float2(q_9.x, (q_9.y - (0.11 * sin(((q_9.x * 6.5) + (s_9.y * 6.2831855))))));
    const float _e70 = sdSeg(sv, float2(-0.92, 0.0), float2(-0.14, 0.0));
    float stalk = (_e70 - 0.052);
    const float _e74 = smin(_e49, stalk, 0.13);
    return _e74;
}

float chainSD(float2 q_10, float2 s_10, float calcify_10)
{
    float sd_1 = 10.0;
    uint j_1 = 0u;
    bool local_4 = (bool)0;

    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e66 = j_1;
            j_1 = (_e66 + 1u);
        }
        loop_init_2 = false;
        uint _e7 = j_1;
        if ((_e7 < 4u)) {
        } else {
            break;
        }
        {
            uint _e10 = j_1;
            float x_7 = ((float(_e10) - 1.5) * 0.41);
            float2 v_10 = (q_10 - float2(x_7, (0.13 * sin(((x_7 * 4.8) + (s_10.y * 5.0))))));
            uint _e27 = j_1;
            if (!((_e27 == 1u))) {
                uint _e33 = j_1;
                local_4 = (_e33 == 2u);
            } else {
                local_4 = true;
            }
            bool _e37 = local_4;
            uint _e43 = j_1;
            float r_5 = ((0.27 + (0.04 * float(_e37))) + (0.025 * sin(((float(_e43) * 2.1) + (s_10.x * 5.0)))));
            const float _e61 = facetSD((v_10 * float2(0.95, 1.06)), r_5, 7.0, 0.55, calcify_10);
            float _e62 = sd_1;
            const float _e64 = smin(_e62, _e61, 0.085);
            sd_1 = _e64;
        }
    }
    float _e68 = sd_1;
    return _e68;
}

float latticeSD(float2 q_11, float2 s_11, float calcify_11)
{
    float2 v_11 = float2(q_11.x, (q_11.y + (0.09 * sin(((q_11.x * 3.6) + (s_11.y * 3.0))))));
    float c_10 = smoothstep(0.3, 0.85, calcify_11);
    float p_14 = lerp(1.42, 1.1, c_10);
    float ax = pow(((abs(v_11.x) * 1.02) + 0.0001), p_14);
    float ay = pow(((abs(v_11.y) * 1.78) + 0.0001), p_14);
    float lens = ((pow((ax + ay), (1.0 / p_14)) - lerp(0.92, 1.02, c_10)) * 0.65);
    return lens;
}

float bodySD(float2 q_12, uint shape_2, float2 s_12, float time_1, float calcify_12)
{
    switch(shape_2) {
        case 1u: {
            const float _e6 = radiateSD(q_12, s_12, true, calcify_12);
            return _e6;
        }
        case 2u: {
            const float _e8 = radiateSD(q_12, s_12, false, calcify_12);
            return _e8;
        }
        case 3u: {
            const float _e9 = desmidSD(q_12, s_12, calcify_12);
            return _e9;
        }
        case 4u: {
            const float _e10 = hornSD(q_12, s_12, calcify_12);
            return _e10;
        }
        case 5u: {
            const float _e11 = spindleSD(q_12, s_12, calcify_12);
            return _e11;
        }
        case 6u: {
            const float _e12 = slipperSD(q_12, s_12, calcify_12);
            return _e12;
        }
        case 7u: {
            const float _e13 = spiralSD(q_12, s_12, calcify_12);
            return _e13;
        }
        case 8u: {
            const float _e14 = vacuolateSD(q_12, s_12, calcify_12);
            return _e14;
        }
        case 9u: {
            const float _e15 = bellSD(q_12, s_12, calcify_12);
            return _e15;
        }
        case 10u: {
            const float _e16 = chainSD(q_12, s_12, calcify_12);
            return _e16;
        }
        case 11u: {
            const float _e17 = latticeSD(q_12, s_12, calcify_12);
            return _e17;
        }
        default: {
            const float _e18 = loboseSD(q_12, s_12, time_1, calcify_12);
            return _e18;
        }
    }
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

float shapeAt(float2 q_13, uint kind, uint plan, float2 s_13)
{
    float2 p_2 = (float2)0;
    bool local_5 = (bool)0;
    float sd_2 = (float)0;

    p_2 = q_13;
    if (!((plan == 0u))) {
        local_5 = (plan > 11u);
    } else {
        local_5 = true;
    }
    bool _e13 = local_5;
    if (_e13) {
        float _e16 = view.anim;
        float turn = ((_e16 * 0.23) / (3.0 + floor((s_13.x * 3.0))));
        float2 cs = float2(cos(turn), sin(turn));
        p_2 = float2(((q_13.x * cs.x) - (q_13.y * cs.y)), ((q_13.x * cs.y) + (q_13.y * cs.x)));
    }
    float2 _e45 = p_2;
    float2 inTile = clamp(_e45, (-1.2304688).xx, (1.2304688).xx);
    uint2 tile = uint2(naga_mod(kind, SHAPE_COLS), naga_div(kind, SHAPE_COLS));
    float2 at = ((float2((tile * SHAPE_TILE)) + ((((inTile / (1.25).xx) * 0.5) + (0.5).xx) * 64.0)) / (2048.0).xx);
    float4 v_12 = shapeTex.SampleLevel(shapeSamp, at, 0.0);
    uint4 _e78 = shapePlans.Load(int3(tile, int(0)));
    uint plans = _e78.x;
    sd_2 = v_12.x;
    if ((((plans >> 8u) & 255u) == plan)) {
        sd_2 = v_12.y;
    }
    if ((((plans >> 16u) & 255u) == plan)) {
        sd_2 = v_12.z;
    }
    if ((((plans >> 24u) & 255u) == plan)) {
        sd_2 = v_12.w;
    }
    float _e100 = sd_2;
    float2 _e101 = p_2;
    return (_e100 + length((_e101 - inTile)));
}

float bodyAspect(float2 s_14, float swim, float pace)
{
    return (((0.82 + (s_14.x * 0.38)) + (min(swim, 1.5) * 0.1)) * (1.0 + (0.3 * pace)));
}

float bendShift2_(float x_2, float b1_, float b2_)
{
    float b_6 = ((x_2 < 0.0) ? lerp(b1_, b2_, smoothstep(0.0, 0.85, -(x_2))) : b1_);
    return ((b_6 * abs(x_2)) * min(abs(x_2), 1.0));
}

float bodyArea(uint shape_3, float2 s_15)
{
    switch(shape_3) {
        case 1u: {
            return 0.312;
        }
        case 2u: {
            return 0.382;
        }
        case 3u: {
            return 0.34;
        }
        case 4u: {
            return 0.355;
        }
        case 5u: {
            return 0.365;
        }
        case 6u: {
            return 0.46;
        }
        case 7u: {
            return 0.405;
        }
        case 8u: {
            const float _e14 = sqr((0.33 + (s_15.x * 0.09)));
            return (0.618 - (_e14 / 1.1));
        }
        case 9u: {
            return 0.212;
        }
        case 10u: {
            return 0.315;
        }
        case 11u: {
            return 0.365;
        }
        default: {
            return 0.505;
        }
    }
}

CellOutline ConstructCellOutline(float arg0, float2 arg1) {
    CellOutline ret = (CellOutline)0;
    ret.sd = arg0;
    ret.q = arg1;
    return ret;
}

CellOutline cellOutline(float2 uv_1, float2 dir_1, float radius_4, float seed, uint shape_4, uint kind_1, float4 traits, float2 s_16, float pace_1, float2 bend, float2 pear, float2 rest)
{
    float2 motion = (float2)0;
    float2 q_14 = (float2)0;
    float sx = (float)0;
    float sy = (float)0;
    float teeth = 0.0;
    float sd_3 = 0.0;

    float pc = max(pace_1, 0.0);
    const float _e15 = bodyAspect(s_16, traits.x, pc);
    const float2 _e16 = localPoint(uv_1, dir_1);
    motion = (_e16 * float2((1.0 / _e15), _e15));
    float _e23 = motion.y;
    float _e25 = motion.x;
    const float _e28 = bendShift2_(_e25, bend.x, bend.y);
    motion.y = (_e23 - _e28);
    float _e31 = motion.x;
    float taperX = clamp(_e31, -1.0, 1.0);
    float _e38 = motion.x;
    float _e43 = motion.x;
    float taperScale = (((pc * 0.35) * (smoothstep(0.0, -0.9, _e38) - smoothstep(0.0, 0.9, _e43))) - ((pear.x * 0.55) * taperX));
    if ((taperScale != 0.0)) {
        float _e57 = motion.y;
        motion.y = (_e57 * exp(taperScale));
    }
    float _e61 = motion.x;
    float _e66 = motion.y;
    float _e68 = motion.y;
    motion.x = (_e61 + ((pear.y * 0.24) * ((_e66 * _e68) - 0.25)));
    float give = (1.0 - (traits.z * 0.7));
    float _e83 = view.anim;
    float flowing = ((seed * 6.2831855) + ((_e83 * (0.2 + (traits.y * 0.18))) * give));
    float held = (seed * 6.2831855);
    float2 _e94 = motion;
    q_14 = _e94;
    float shearA = lerp(0.055, 0.088, give);
    float _e100 = q_14.y;
    sx = sin(((_e100 * 3.8) + flowing));
    if ((rest.x > 0.0)) {
        float _e109 = sx;
        float _e111 = q_14.y;
        sx = lerp(_e109, sin(((_e111 * 3.8) + held)), rest.x);
    }
    float _e119 = q_14.x;
    float _e120 = sx;
    float _e128 = q_14.y;
    q_14.x = (_e119 + ((shearA * _e120) + (((s_16.y - 0.5) * 0.18) * _e128)));
    float _e133 = q_14.x;
    sy = sin(((_e133 * 4.2) + (flowing * 1.3)));
    if ((rest.x > 0.0)) {
        float _e144 = sy;
        float _e146 = q_14.x;
        sy = lerp(_e144, sin(((_e146 * 4.2) + (held * 1.3))), rest.x);
    }
    float _e156 = q_14.y;
    float _e159 = sy;
    q_14.y = (_e156 + ((shearA * 0.88) * _e159));
    if ((pc > 0.0)) {
        float _e165 = q_14.y;
        float _e170 = q_14.x;
        float _e178 = view.anim;
        float _e185 = q_14.x;
        q_14.y = (_e165 + ((((pc * 0.085) * give) * sin((((_e170 * 4.2) + (seed * 40.0)) + (_e178 * 5.0)))) * (0.3 + (0.7 * smoothstep(0.5, -0.8, _e185)))));
    }
    float _e196 = q_14.y;
    float _e198 = q_14.x;
    const float _e199 = atan2z(_e196, _e198);
    float _e207 = view.anim;
    float2 _e219 = q_14;
    float ripple = ((0.016 * sin((((_e199 * 5.0) + (seed * 23.0)) + (((_e207 * 0.6) * give) * (1.0 - rest.x))))) * smoothstep(0.1, 0.4, length(_e219)));
    const float _e225 = fineLOD(radius_4);
    const bool _e226 = small();
    float fl = (_e226 ? 0.0 : _e225);
    if ((fl > 0.0)) {
        teeth = (((traits.w * fl) * 0.018) * pow(max(0.0, cos(((_e199 * 17.0) + (seed * 11.0)))), 6.0));
    }
    if (SHAPE_ATLAS) {
        float2 _e251 = q_14;
        const float _e252 = shapeAt(_e251, kind_1, shape_4, s_16);
        sd_3 = _e252;
    } else {
        float2 _e253 = q_14;
        float _e256 = view.anim;
        const float _e258 = bodySD(_e253, shape_4, s_16, _e256, traits.z);
        sd_3 = _e258;
    }
    if ((rest.y > 0.0)) {
        float _e262 = sd_3;
        float2 _e263 = q_14;
        const float _e265 = bodyArea(shape_4, s_16);
        sd_3 = lerp(_e262, (length(_e263) - sqrt(_e265)), (0.9 * smoothstep(0.0, 1.0, rest.y)));
    }
    float _e275 = sd_3;
    float _e277 = teeth;
    float2 _e283 = q_14;
    const CellOutline celloutline = ConstructCellOutline(((_e275 - ripple) - (_e277 * (1.0 - rest.y))), _e283);
    return celloutline;
}

float ghostFade(uint how, float t_1)
{
    if ((how == 3u)) {
        return 0.0;
    }
    return ((how == 1u) ? smoothstep(0.25, 0.85, t_1) : smoothstep(0.5, 1.0, t_1));
}

float smoothUnion(float a_4, float b_4, float k_3)
{
    float h_2 = (max((k_3 - abs((a_4 - b_4))), 0.0) / k_3);
    return (min(a_4, b_4) - (((h_2 * h_2) * k_3) * 0.25));
}

float3 siltCol()
{
    float _e6 = view.matterGain;
    return (float3(0.3, 0.34, 0.46) * _e6);
}

float3 huskCol(Particle p_3)
{
    uint _e1 = p_3.col;
    float3 h_3 = (float4(_e1 & 0xFF, _e1 >> 8 & 0xFF, _e1 >> 16 & 0xFF, _e1 >> 24) / 255.0).xyz;
    float _e20 = view.matterGain;
    return (((lerp((h_3 * 0.6), float3(0.42, 0.28, 0.16), 0.55) * (0.25 + (p_3.energy * 0.6))) * _e20) * 1.4);
}

float4 dietWeights(float photo, float dFlesh, float dHusk, float calcify_13, float tileX)
{
    float wProd = clamp((photo * 1.45), 0.0, 1.0);
    float wPred = (clamp((dFlesh * 1.65), 0.0, 1.0) * (1.0 - (0.7 * wProd)));
    float wTest = clamp(max((calcify_13 * 1.35), (tileX * 0.9)), 0.0, 1.0);
    float wScav = ((clamp((dHusk * 1.45), 0.0, 1.0) * (1.0 - (0.6 * wProd))) * (1.0 - (0.5 * wPred)));
    float wGraz = max(0.0, (1.0 - max(max(wProd, wPred), max(wScav, wTest))));
    float wSum = max(((((wProd + wPred) + wTest) + wScav) + wGraz), 0.0001);
    return (float4(wProd, wPred, wTest, wScav) / (wSum).xxxx);
}

float crumbleAt(Particle p_4)
{
    bool local_6 = (bool)0;
    float t_2 = (float)0;
    float drawn = (float)0;
    uint k_4 = 1u;

    float a_8 = p_4.age;
    float _e6 = view.crumble[0].x;
    if (!((_e6 < 0.0))) {
        local_6 = (a_8 > 9.8);
    } else {
        local_6 = true;
    }
    bool _e15 = local_6;
    if (_e15) {
        return a_8;
    }
    float _e20 = view.crumble[0].x;
    if ((a_8 < _e20)) {
        return -1.0;
    }
    float _e27 = view.crumble[0].y;
    t_2 = _e27;
    float _e33 = view.crumble[0].x;
    drawn = _e33;
    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e61 = k_4;
            k_4 = (_e61 + 1u);
        }
        loop_init_3 = false;
        uint _e37 = k_4;
        if ((_e37 < 8u)) {
        } else {
            break;
        }
        {
            uint _e42 = k_4;
            float4 c_11 = view.crumble[(_e42 >> 1u)];
            uint _e49 = k_4;
            float2 r_6 = (((_e49 & 1u) == 1u) ? c_11.zw : c_11.xy);
            if ((r_6.x >= a_8)) {
                float _e57 = t_2;
                return _e57;
            }
            t_2 = r_6.y;
            drawn = r_6.x;
        }
    }
    float _e63 = t_2;
    float _e64 = drawn;
    float _e69 = view.crumble[0].x;
    return max(_e63, (a_8 - ((_e64 - _e69) / 7.0)));
}

float grainRadius(uint id_3, bool framboid)
{
    const float _e4 = renderHash((id_3 + 77u));
    return (0.2 * (framboid ? 0.5 : (0.8 + (0.4 * _e4))));
}

float crumbleR(Particle p_5)
{
    const float _e7 = grainRadius(p_5.id, ((p_5.info & 15u) == 13u));
    float _e10 = view.ppu;
    return max((_e7 * _e10), 1.5);
}

float2 grainSeed(uint id_4)
{
    const uint _e1 = pcgHash(id_4);
    const uint _e5 = pcgHash(id_4);
    return (float2(float((_e1 & 65535u)), float((_e5 >> 16u))) / (65536.0).xx);
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

float grainHash(float2 seed_1, float k_5)
{
    uint2 s_19 = naga_f2u32(((seed_1 * 65536.0) + (0.5).xx));
    const uint _e18 = pcgHash((naga_f2u32((k_5 + 0.5)) * 2654435769u));
    const float _e20 = renderHash(((s_19.x | (s_19.y << 16u)) ^ _e18));
    return _e20;
}

PolyForm ConstructPolyForm(uint arg0, float arg1, float arg2, float arg3, float arg4) {
    PolyForm ret = (PolyForm)0;
    ret.n = arg0;
    ret.r0_ = arg1;
    ret.jit = arg2;
    ret.spread = arg3;
    ret.stretch = arg4;
    return ret;
}

PolyForm polyForm(uint ty, float2 H)
{
    PolyForm F = (PolyForm)0;

    const float _e4 = grainHash(H, 3.0);
    const float _e15 = grainHash(H, 1.0);
    F = ConstructPolyForm((6u + naga_f2u32((_e4 * 4.99))), (0.48 + (0.2 * H.y)), 0.8, 0.55, (1.0 + (0.5 * _e15)));
    if ((ty == 1u)) {
        const float _e29 = grainHash(H, 3.0);
        const float _e39 = grainHash(H, 1.0);
        F = ConstructPolyForm(((_e29 > 0.6) ? 5u : 4u), (0.42 + (0.14 * H.y)), 0.2, 0.35, (1.2 + (0.5 * _e39)));
    }
    if ((ty == 2u)) {
        const float _e56 = grainHash(H, 1.0);
        F = ConstructPolyForm(6u, (0.3 + (0.08 * H.y)), 0.25, 0.2, (1.8 + (0.6 * _e56)));
    }
    if ((ty == 6u)) {
        const float _e68 = grainHash(H, 3.0);
        float _e74 = F.r0_;
        const float _e76 = grainHash(H, 1.0);
        F = ConstructPolyForm((6u + naga_f2u32((_e68 * 2.99))), _e74, 0.7, 0.5, (1.1 + (0.4 * _e76)));
    }
    float _e86 = F.r0_;
    float _e88 = F.stretch;
    float _e90 = F.spread;
    F.r0_ = min(_e86, (0.86 / (_e88 * (1.0 + (0.5 * _e90)))));
    PolyForm _e99 = F;
    const PolyForm polyform = _e99;
    return polyform;
}

float2 grainReach(uint ty_1, float2 H_1, bool framboid_1)
{
    float2 e = (0.96).xx;

    if (!(framboid_1)) {
        switch(ty_1) {
            case 0u:
            case 1u:
            case 2u:
            case 6u: {
                const PolyForm _e7 = polyForm(ty_1, H_1);
                float c_12 = ((_e7.r0_ * (1.0 + (0.5 * _e7.spread))) / cos(min((((0.5 * (1.0 + _e7.jit)) * 6.2831855) / float(_e7.n)), 1.2)));
                e = float2((c_12 * _e7.stretch), c_12);
                break;
            }
            case 3u: {
                const float _e33 = grainHash(H_1, 1.0);
                e = ((float2((1.0 + (0.45 * _e33)), 1.0) * (0.55 + (0.15 * H_1.y))) * 1.15);
                break;
            }
            case 4u: {
                e = float2(0.84, 0.73);
                break;
            }
            case 5u: {
                const float _e57 = grainHash(H_1, 9.0);
                e = ((_e57 < 0.6) ? (0.67).xx : float2(0.75, 0.23));
                break;
            }
            default: {
                e = float2(0.88, 0.31);
                break;
            }
        }
    }
    float2 _e64 = e;
    return min(_e64, (1.35).xx);
}

uint grainKind(uint id_5, bool reef, bool framboid_2)
{
    if (framboid_2) {
        return 0u;
    }
    const float _e6 = renderHash((id_5 ^ 2654435769u));
    return (reef ? ((_e6 < 0.3) ? 4u : ((_e6 < 0.55) ? 6u : ((_e6 < 0.75) ? 3u : ((_e6 < 0.88) ? 5u : 7u)))) : ((_e6 < 0.35) ? 0u : ((_e6 < 0.55) ? 1u : ((_e6 < 0.67) ? 2u : ((_e6 < 0.82) ? 3u : ((_e6 < 0.88) ? 4u : ((_e6 < 0.93) ? 5u : ((_e6 < 0.97) ? 6u : 7u))))))));
}

float2 crumbSite(uint j_2, uint id_6)
{
    const float _e9 = renderHash((((id_6 * 7u) + (j_2 * 131u)) + 5u));
    const float _e17 = renderHash((((id_6 * 7u) + (j_2 * 131u)) + 9u));
    if ((j_2 == 0u)) {
        return ((float2(_e9, _e17) - (0.5).xx) * 0.25);
    }
    const float _e40 = renderHash((id_6 + 3u));
    float a_9 = (((((float((j_2 - 1u)) + 0.2) + (0.6 * _e9)) / 5.0) * 6.2831855) + (_e40 * 6.2831855));
    return (float2(cos(a_9), sin(a_9)) * (0.52 + (0.22 * _e17)));
}

float grainCell(float2 c)
{
    return frac((sin(dot(c, float2(127.1, 311.7))) * 43758.547));
}

float grainNoiseGrad(float2 c_1, float2 f)
{
    const float _e2 = grainCell(c_1);
    return (dot(((float2(_e2, frac((_e2 * 37.17))) * 2.0) - (1.0).xx), f) * 1.3);
}

float grainNoise(float2 p_6)
{
    float2 q_19 = mul(p_6, float2x2(float2(0.8, 0.6), float2(-0.6, 0.8)));
    float2 c_13 = floor(q_19);
    float2 f_2 = frac(q_19);
    float2 w_3 = (((f_2 * f_2) * f_2) * ((f_2 * ((f_2 * 6.0) - (15.0).xx)) + (10.0).xx));
    const float _e23 = grainNoiseGrad(c_13, f_2);
    const float _e32 = grainNoiseGrad((c_13 + float2(1.0, 0.0)), (f_2 - float2(1.0, 0.0)));
    const float _e43 = grainNoiseGrad((c_13 + float2(0.0, 1.0)), (f_2 - float2(0.0, 1.0)));
    const float _e52 = grainNoiseGrad((c_13 + float2(1.0, 1.0)), (f_2 - float2(1.0, 1.0)));
    float n_1 = lerp(lerp(_e23, _e32, w_3.x), lerp(_e43, _e52, w_3.x), w_3.y);
    return clamp((0.5 + (0.9 * n_1)), 0.0, 1.0);
}

float4 crumbleColor(PO i, Particle p_7, float far)
{
    float2 S[6] = (float2[6])0;
    uint j_3 = 0u;
    float3 col = (0.0).xxx;
    float cover = 0.0;
    uint j_4 = 0u;
    float edge = (float)0;
    uint k_6 = (uint)0;
    float c_2 = (float)0;
    uint m = 0u;
    bool local_7 = (bool)0;

    float _e7 = view.pointSize;
    const float _e9 = detailLOD(min(i.geom.x, _e7));
    bool framboid_3 = ((p_7.info & 15u) == 13u);
    const float _e15 = crumbleAt(p_7);
    float u_5 = clamp((_e15 / 1.8), 0.0, 1.0);
    const float _e21 = crumbleR(p_7);
    const float2 _e23 = grainSeed(p_7.id);
    const uint _e30 = grainKind(p_7.id, ((p_7.info & CRUMB_REEF) != 0u), framboid_3);
    const float2 _e31 = grainReach(_e30, _e23, framboid_3);
    float2 E = (_e31 * 0.8);
    float rm = (0.5 * (E.x + E.y));
    float2 ax_1 = float2(cos((_e23.x * 6.2831855)), sin((_e23.x * 6.2831855)));
    float2 q_20 = (i.uv * (i.geom.x / _e21));
    float2 w_4 = float2(dot(q_20, ax_1), dot(q_20, float2(-(ax_1.y), ax_1.x)));
    float aa_1 = (1.0 / _e21);
    float3 L = normalize(float3(dot(TO_LIGHT, ax_1), dot(TO_LIGHT, float2(-(ax_1.y), ax_1.x)), 0.7));
    const float3 _e73 = siltCol();
    float crack = smoothstep(0.0, 0.1, u_5);
    float apart = (1.0 - pow((1.0 - smoothstep(0.05, 0.5, u_5)), 3.0));
    float _e88 = view.pointSize;
    float chip = min(1.0, (((0.4 * _e88) / _e21) / (0.36 * rm)));
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_4) {
            uint _e110 = j_3;
            j_3 = (_e110 + 1u);
        }
        loop_init_4 = false;
        uint _e100 = j_3;
        if ((_e100 < CRUMB_N)) {
        } else {
            break;
        }
        {
            uint _e103 = j_3;
            uint _e105 = j_3;
            const float2 _e107 = crumbSite(_e105, p_7.id);
            S[min(uint(_e103), 5u)] = (_e107 * E);
        }
    }
    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e404 = j_4;
            j_4 = (_e404 + 1u);
        }
        loop_init_5 = false;
        uint _e119 = j_4;
        if ((_e119 < CRUMB_N)) {
        } else {
            break;
        }
        {
            uint _e125 = j_4;
            const float _e131 = renderHash((((p_7.id * 13u) + (_e125 * 71u)) + 1u));
            uint _e135 = j_4;
            const float _e141 = renderHash((((p_7.id * 13u) + (_e135 * 71u)) + 2u));
            uint _e142 = j_4;
            float2 s_20 = S[min(uint(_e142), 5u)];
            uint _e145 = j_4;
            bool mid = (_e145 == 0u);
            float2 out_1 = (mid ? (float2(_e131, _e141) - (0.5).xx) : (s_20 / (max(length(s_20), 0.0001)).xx));
            float2 off = ((((out_1 * rm) * (0.22 + (0.3 * _e131))) * apart) * (mid ? 0.25 : 1.0));
            float rot = (((_e141 - 0.5) * 1.1) * apart);
            float crumb = (mid ? 0.0 : smoothstep((0.3 + (0.25 * _e131)), (0.82 + (0.12 * _e131)), u_5));
            float keep = (mid ? lerp(1.0, chip, smoothstep(0.35, 1.0, u_5)) : (1.0 - (0.3 * crumb)));
            float2 d_2 = ((w_4 - s_20) - off);
            float cr = cos(rot);
            float sr = sin(rot);
            float2 wr = (s_20 + (float2(((cr * d_2.x) + (sr * d_2.y)), ((cr * d_2.y) - (sr * d_2.x))) / (keep).xx));
            const float _e215 = atan2z(wr.y, wr.x);
            float rough = ((1.0 + (0.05 * sin(((_e215 * 5.0) + (_e23.y * 40.0))))) + (0.035 * sin(((_e215 * 9.0) + (_e23.x * 23.0)))));
            float ell = ((rough - length((wr / E))) * min(E.x, E.y));
            edge = 9.0;
            k_6 = 0u;
            uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
            bool loop_init_6 = true;
            while(true) {
                if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
                loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
                if (!loop_init_6) {
                    uint _e273 = k_6;
                    k_6 = (_e273 + 1u);
                }
                loop_init_6 = false;
                uint _e248 = k_6;
                if ((_e248 < CRUMB_N)) {
                } else {
                    break;
                }
                {
                    uint _e251 = k_6;
                    uint _e252 = j_4;
                    if ((_e251 == _e252)) {
                        continue;
                    }
                    uint _e254 = k_6;
                    float2 _e256 = S[min(uint(_e254), 5u)];
                    float2 dk = (_e256 - s_20);
                    float _e258 = edge;
                    edge = min(_e258, ((dot(dk, dk) - (2.0 * dot((wr - s_20), dk))) / (2.0 * max(length(dk), 0.0001))));
                }
            }
            float px = (aa_1 / keep);
            float _e277 = edge;
            c_2 = (smoothstep(-(px), px, (_e277 - (0.025 * apart))) * smoothstep(-(px), px, ell));
            const float _e292 = grainNoise(((wr * 7.0) + (float2(_e131, _e141) * 17.0)));
            float _e293 = edge;
            float inner = clamp((min(_e293, ell) / (0.3 * rm)), 0.0, 1.0);
            float _e301 = c_2;
            c_2 = (_e301 * (1.0 - smoothstep(-0.1, 0.1, ((crumb * 1.3) - ((0.5 * _e292) + (0.5 * inner))))));
            float _e316 = c_2;
            if ((_e316 <= 0.0)) {
                continue;
            }
            float2 tip = ((float2(_e141, _e131) - (0.5).xx) * (0.25 + (0.9 * apart)));
            float lit_ = (0.6 + (0.7 * max(dot(normalize(float3(tip, 1.0)), L), 0.0)));
            float _e345 = edge;
            float rim = (lerp(lerp(1.0, 0.45, crack), 1.0, smoothstep(0.0, (0.04 + (2.0 * px)), _e345)) * lerp(0.7, 1.0, smoothstep(0.0, (0.03 + (2.0 * px)), ell)));
            const float _e369 = grainNoise(((wr * 9.0) + (_e23 * 31.0)));
            float face = ((((0.9 + (0.2 * _e131)) * (0.88 + (0.24 * _e369))) * rim) * lit_);
            float3 sc_2 = lerp(i.col, _e73, (max(crumb, (mid ? smoothstep(0.3, 1.0, u_5) : 0.0)) * 0.7));
            float3 _e387 = col;
            float _e388 = c_2;
            float _e393 = c_2;
            col = ((_e387 * (1.0 - _e388)) + ((sc_2 * face) * _e393));
            float _e396 = cover;
            float _e397 = c_2;
            float _e398 = cover;
            cover = (_e396 + (_e397 * (1.0 - _e398)));
        }
    }
    uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
    bool loop_init_7 = true;
    while(true) {
        if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
        loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
        if (!loop_init_7) {
            uint _e527 = m;
            m = (_e527 + 1u);
        }
        loop_init_7 = false;
        uint _e408 = m;
        if ((_e408 < 14u)) {
        } else {
            break;
        }
        {
            uint _e414 = m;
            const float _e420 = renderHash((((p_7.id * 17u) + (_e414 * 37u)) + 3u));
            uint _e424 = m;
            const float _e430 = renderHash((((p_7.id * 17u) + (_e424 * 37u)) + 4u));
            uint _e434 = m;
            const float _e440 = renderHash((((p_7.id * 17u) + (_e434 * 37u)) + 5u));
            float life = (((u_5 - 0.32) - (0.45 * _e420)) / 0.3);
            if (!((life <= 0.0))) {
                local_7 = (life >= 1.0);
            } else {
                local_7 = true;
            }
            bool _e456 = local_7;
            if (_e456) {
                continue;
            }
            uint _e458 = m;
            float2 s_21 = S[min(uint((1u + naga_mod(_e458, 5u))), 5u)];
            float2 shed = ((s_21 * (1.0 + (0.45 * apart))) + (((float2(_e430, _e440) - (0.5).xx) * 0.5) * rm));
            float2 at_1 = (shed + (((((s_21 / (max(length(s_21), 0.0001)).xx) * 0.25) + ((float2(_e440, _e420) - (0.5).xx) * 0.35)) * rm) * sqrt(life)));
            float r_7 = max((0.035 * rm), (0.9 * aa_1));
            float2 dd = (w_4 - at_1);
            float g = ((exp((-(dot(dd, dd)) / (r_7 * r_7))) * sin((3.1415927 * life))) * 0.8);
            float3 _e512 = col;
            col = ((_e512 * (1.0 - g)) + ((_e73 * 1.2) * g));
            float _e520 = cover;
            float _e521 = cover;
            cover = (_e520 + (g * (1.0 - _e521)));
        }
    }
    float3 _e531 = col;
    float _e537 = cover;
    return float4(lerp((i.col * far), (_e531 * 1.15), _e9), lerp((far * 0.7), _e537, _e9));
}

float4 dfNoise4_(float2 p_8, uint su)
{
    float2 off_1 = (float2(float((su & 65535u)), float((su >> 16u))) * 1.5258789e-5);
    float4 _e17 = noiseTex.SampleLevel(noiseSamp, ((p_8 * 0.125) + off_1), 0.0);
    return _e17;
}

float dfValNoise(float2 p_9, uint su_1)
{
    const float4 _e2 = dfNoise4_(p_9, su_1);
    return _e2.x;
}

float2 huskLight(float2 v_4, float seed_2, float aa, float2 dir_2)
{
    const float _e6 = atan2z(v_4.y, v_4.x);
    float a_10 = (_e6 + (seed_2 * 6.2831855));
    float fold = length((v_4 * float2(0.86, 1.55)));
    float wall = ((0.64 + (0.1 * sin(((a_10 * 3.0) + (seed_2 * 21.0))))) + (0.06 * sin((a_10 * 7.0))));
    float breaks = smoothstep(-0.85, -0.55, sin(((a_10 * 3.0) + (seed_2 * 37.0))));
    const float2 _e41 = localPoint(TO_LIGHT, dir_2);
    float t_9 = ((fold - wall) / 0.075);
    float tube = (1.0 - smoothstep(0.8, (1.0 + (aa / 0.075)), abs(t_9)));
    float2 outward = normalize(((v_4 * float2(0.74, 2.4)) + (1e-5).xx));
    float3 n_2 = normalize(float3((outward * t_9), sqrt(max((1.0 - (t_9 * t_9)), 0.05))));
    float3 toLight = normalize(float3(_e41, 0.7));
    float nDotL = max(dot(n_2, toLight), 0.0);
    const float _e81 = sqr(((abs(t_9) - 0.72) / 0.24));
    float rimDiff = ((exp(-(_e81)) * breaks) * (0.28 + ((0.85 * nDotL) * nDotL)));
    float membrane = (((tube * breaks) * (0.3 + (0.88 * nDotL))) + (0.42 * rimDiff));
    float wave = (((v_4.x * 9.0) + (seed_2 * 5.0)) + (1.5 * sin(((v_4.y * 6.0) + (seed_2 * 3.0)))));
    float2 slope = (cos(wave) * normalize(float2(1.0, cos(((v_4.y * 6.0) + (seed_2 * 3.0))))));
    float inFilm = (1.0 - smoothstep((wall - 0.14), (wall - 0.04), fold));
    float crinkle = (sin((((v_4.x * 23.0) + (v_4.y * 17.0)) + (seed_2 * 19.0))) * cos((((v_4.y * 29.0) - (v_4.x * 13.0)) + (seed_2 * 31.0))));
    const float _e169 = dfValNoise(((v_4 * 9.5) + float2((seed_2 * 17.0), (seed_2 * 23.0))), naga_f2u32((seed_2 * 65535.0)));
    float residue = (pow(max(_e169, 0.0), 4.0) * 0.45);
    float film = (inFilm * (((0.13 + (0.16 * dot(slope, _e41))) + (0.07 * crinkle)) + residue));
    const float _e190 = spriteMean(12u);
    return float2(((max((membrane + film), 0.0) * _e190) / 0.3), clamp(((tube * breaks) + (0.96 * inFilm)), 0.0, 1.0));
}

float sunAt(float2 wp_1)
{
    uint _e3 = view.flags;
    if (((_e3 & 1u) == 0u)) {
        return 0.0;
    }
    float _e12 = view.sun.y;
    float _e16 = view.sun.y;
    float2 _e21 = view.world;
    float _e25 = view.sun.w;
    float4 _e28[4] = view.tide;
    float4 _e31 = view.tidePh;
    const float _e32 = tideAt(wp_1, _e21, _e25, _e28, _e31);
    float _e37 = view.sun.x;
    float _e43 = view.sun.z;
    float base = ((_e12 + (((1.0 - _e16) * _e32) * _e37)) * _e43);
    float4 _e47 = view.lamp;
    float2 _e50 = view.world;
    const float _e51 = lampOf(wp_1, _e47, _e50);
    const float _e52 = withLamp(base, _e51);
    float _e56 = view.sun.y;
    const float _e57 = litR(_e52, _e56);
    return clamp(_e57, 0.0, 1.2);
}

float sparkSun(Particle p_10)
{
    const float _e2 = sunAt(p_10.pos);
    const float _e6 = renderHash((p_10.id + 89u));
    return ((_e6 <= 0.3) ? _e2 : 0.0);
}

float2 sparkRock(uint id_7)
{
    const float _e3 = renderHash((id_7 + 101u));
    const float _e6 = renderHash((id_7 + 131u));
    const float _e9 = renderHash((id_7 + 151u));
    const float _e12 = renderHash((id_7 + 171u));
    float4 h_4 = float4(_e3, _e6, _e9, _e12);
    float _e16 = view.time;
    float2 a_11 = (((0.0015339808 * _e16) * floor((float2(700.0, 900.0) + (1100.0 * h_4.xy)))) + (6.2831855 * h_4.zw));
    return float2(sin(a_11.x), cos(a_11.y));
}

float3 cellWhite(float3 col_1)
{
    return lerp(col_1, ((dot(col_1, float3(0.2126, 0.7152, 0.0722))).xxx * float3(0.89, 1.0, 1.26)), 0.6);
}

float4 matterColor(PO i_1, Particle p_11, float far_1)
{
    float f_1 = 0.0;
    float cover_1 = 0.0;
    float r_1 = (float)0;
    float facets = (float)0;
    float3 mCol = (float3)0;
    bool local_8 = (bool)0;

    if (((i_1.shape & 255u) == 14u)) {
        const float4 _e8 = crumbleColor(i_1, p_11, far_1);
        return _e8;
    }
    float _e13 = view.pointSize;
    const float _e15 = detailLOD(min(i_1.geom.x, _e13));
    const float _e17 = renderHash(p_11.id);
    const float2 _e21 = localPoint(i_1.uv, i_1.geom.zw);
    float aa_2 = max(0.003, (0.75 / i_1.geom.x));
    {
        const float _e34 = atan2z(_e21.y, _e21.x);
        float a_12 = (_e34 + (_e17 * 6.2831855));
        r_1 = length(_e21);
        float sides_2 = (4.0 + floor((_e17 * 4.0)));
        const float _e46 = polygonRadius(a_12, sides_2, 0.08);
        float edge_3 = (_e46 * ((p_11.kind == SILT) ? ((1.0 + (0.12 * sin(((a_12 * 2.0) + (_e17 * 9.0))))) + (0.06 * sin(((a_12 * 5.0) + (_e17 * 17.0))))) : 1.0));
        float _e74 = r_1;
        float body = (1.0 - smoothstep((edge_3 - aa_2), (edge_3 + aa_2), _e74));
        if (((i_1.shape & 255u) == 12u)) {
            const float2 _e85 = huskLight(_e21, _e17, aa_2, i_1.geom.zw);
            f_1 = _e85.x;
            cover_1 = _e85.y;
        } else {
            facets = ((0.7 + (0.16 * (_e21.x - _e21.y))) + (0.06 * sin((((_e21.x * 17.0) + (_e21.y * 11.0)) + (_e17 * 23.0)))));
            if ((p_11.kind == SILT)) {
                float sector_1 = (6.2831855 / sides_2);
                float k_7 = floor(((a_12 / sector_1) + 0.5));
                float facing = ((k_7 * sector_1) - (_e17 * 6.2831855));
                float _e127 = r_1;
                float side_1 = smoothstep((0.5 - aa_2), (0.5 + aa_2), (_e127 / edge_3));
                const float _e133 = renderHash((p_11.id + 11u));
                const float _e137 = renderHash((p_11.id + 23u));
                float2 tilt = (float2(_e133, _e137) - (0.5).xx);
                float3 n_3 = normalize(float3(lerp((tilt * 0.6), (float2(cos(facing), sin(facing)) * 0.9), side_1), 1.0));
                const float2 _e156 = localPoint(TO_LIGHT, i_1.geom.zw);
                float3 toLight_1 = normalize(float3(_e156, 0.7));
                const float _e165 = renderHash((p_11.id + (naga_f2u32(k_7) * 7u)));
                float tone = (0.85 + (0.3 * _e165));
                float3 half_ = normalize((toLight_1 + float3(0.0, 0.0, 1.0)));
                float glint = pow(max(dot(n_3, half_), 0.0), 40.0);
                const float _e187 = sqr((frac(((a_12 / sector_1) + 0.5)) - 0.5));
                float seams = (1.0 - ((0.25 * exp((-(_e187) * 1600.0))) * side_1));
                const float _e206 = dfValNoise(((_e21 * 11.0) + float2((_e17 * 13.0), (_e17 * 27.0))), p_11.id);
                float mGrain = (0.84 + (0.32 * _e206));
                float _e211 = r_1;
                float rimBand = smoothstep(0.74, 0.96, (_e211 / max(edge_3, 0.0001)));
                const float2 _e224 = localPoint(TO_LIGHT, i_1.geom.zw);
                const float _e228 = sqr(max(dot(float2(cos(facing), sin(facing)), _e224), 0.0));
                float edgeLit = (rimBand * (0.2 + (0.8 * _e228)));
                facets = (((((((0.24 + (0.58 * max(dot(n_3, toLight_1), 0.0))) * tone) * seams) * mGrain) + (0.85 * glint)) + (0.52 * edgeLit)) * 1.28);
                const float _e252 = sparkSun(p_11);
                if ((_e252 > 0.02)) {
                    const float2 _e258 = sparkRock(p_11.id);
                    float3 nr = normalize(float3(lerp(((tilt * 0.6) + (0.35 * _e258)), (float2(cos(facing), sin(facing)) * 0.9), side_1), 1.0));
                    float _e271 = facets;
                    facets = (_e271 + (((6.0 * _e252) * pow(max(dot(nr, half_), 0.0), 80.0)) * 1.3));
                }
            }
            float _e283 = facets;
            const float _e286 = spriteMean(i_1.shape);
            f_1 = (((body * _e283) * _e286) / 0.56);
            cover_1 = body;
        }
    }
    mCol = i_1.col;
    if ((p_11.kind == SILT)) {
        local_8 = (_e15 > 0.1);
    } else {
        local_8 = false;
    }
    bool _e300 = local_8;
    if (_e300) {
        float eR = smoothstep(0.75, 0.98, (length(_e21) / 0.75));
        const float3 _e309 = cellWhite(i_1.col);
        mCol = lerp(i_1.col, (_e309 * float3(0.95, 1.0, 1.08)), ((0.35 * eR) * _e15));
    }
    float3 _e319 = mCol;
    float _e320 = f_1;
    float _e327 = cover_1;
    return float4((_e319 * lerp(far_1, max(0.0, _e320), _e15)), lerp((far_1 * 0.7), _e327, _e15));
}

float insideBump(float x_3)
{
    float t_10 = max(0.0, (1.0 - ((x_3 * x_3) * 0.4444)));
    return (t_10 * t_10);
}

uint dfMixU(uint v_5)
{
    uint x_4 = (uint)0;

    x_4 = ((v_5 * 747796405u) + 2891336453u);
    uint _e6 = x_4;
    uint _e7 = x_4;
    uint _e13 = x_4;
    x_4 = (((_e6 >> ((_e7 >> 28u) + 4u)) ^ _e13) * 277803737u);
    uint _e17 = x_4;
    uint _e20 = x_4;
    return ((_e17 >> 22u) ^ _e20);
}

float2 dfVacuoles(float2 q_15, float vScale, float rLo, float rHi, uint su_2, float swell)
{
    float sp = clamp((0.44 / max(sqrt(vScale), 0.5)), 0.2, 0.46);
    float2 u_6 = (q_15 / (sp).xx);
    int2 ci = naga_f2i32(floor(u_6));
    const uint _e28 = dfMixU((((asuint(ci.x) * 374761393u) ^ (asuint(ci.y) * 668265263u)) ^ su_2));
    if (((float((_e28 & 65535u)) * 1.5258789e-5) > clamp((0.46 + (0.16 * vScale)), 0.25, 0.76))) {
        return float2(1.0, 0.0);
    }
    const uint _e47 = dfMixU((_e28 ^ 2654435769u));
    float hx = (float((_e28 >> 16u)) * 1.5258789e-5);
    float hy = (float((_e47 & 65535u)) * 1.5258789e-5);
    float hw = (float((_e47 >> 16u)) * 1.5258789e-5);
    float2 ctr = (float2(ci) + float2((0.25 + (0.5 * hx)), (0.25 + (0.5 * hy))));
    float2 dv = ((u_6 - ctr) * sp);
    float sx_1 = (0.78 + (0.44 * hw));
    float sk = ((hx - 0.5) * 0.38);
    float2 wv = float2(((dv.x * sx_1) + (dv.y * sk)), (dv.y / sx_1));
    float rv = (lerp(rLo, rHi, (hw * hw)) * swell);
    float rn = (length(wv) / max(min(rv, (sp * 0.35)), 0.0001));
    float hole_2 = smoothstep(0.6, 1.04, rn);
    float crowd = (smoothstep(0.78, 1.02, rn) * (1.0 - smoothstep(1.02, 1.48, rn)));
    return float2(hole_2, crowd);
}

float nucleusAt(float2 q_16, float2 s_17, float seed_3, uint plan_1, float neckMax)
{
    float2 center_ = (float2)0;

    float division = smoothstep(0.0, 0.25, (neckMax - 0.12));
    center_ = float2(((s_17.x - 0.5) * 0.22), ((seed_3 - 0.5) * 0.26));
    if ((plan_1 == 8u)) {
        center_ = float2(-0.43, -0.06);
    }
    if ((plan_1 == 3u)) {
        center_ = float2(-0.35, 0.02);
    }
    if ((plan_1 == 9u)) {
        center_ = float2(0.2, 0.0);
    }
    float2 _e36 = center_;
    float2 nq = (q_16 - _e36);
    float2 wob = abs(((frac(((nq.yx * float2(5.3, 4.1)) + (seed_3 * float2(7.0, 3.0)))) * 2.0) - (1.0).xx));
    return (length((float2((abs(nq.x) - (division * 0.17)), nq.y) / float2((0.17 + (division * 0.04)), (0.21 - (division * 0.055))))) + (0.1 * ((wob.x + wob.y) - 1.0)));
}

float dfTri(float x_5)
{
    return (1.0 - (2.0 * abs(((frac(x_5) * 2.0) - 1.0))));
}

float4 dfOrgLobeLayer(float2 u, float2 lightV, uint su_3, float keepP, bool isLipid, float tSec)
{
    int2 ci_1 = naga_f2i32(floor(u));
    const uint _e18 = dfMixU((((asuint(ci_1.x) * 374761393u) ^ (asuint(ci_1.y) * 668265263u)) ^ su_3));
    if (((float((_e18 & 65535u)) * 1.5258789e-5) > keepP)) {
        return (0.0).xxxx;
    }
    const uint _e29 = dfMixU((_e18 ^ 2654435769u));
    float hx_1 = (float((_e18 >> 16u)) * 1.5258789e-5);
    float hy_1 = (float((_e29 & 65535u)) * 1.5258789e-5);
    float hw_1 = (float((_e29 >> 16u)) * 1.5258789e-5);
    float2 ctr_1 = (float2(ci_1) + float2((0.24 + (0.52 * hx_1)), (0.24 + (0.52 * hy_1))));
    float2 dv_1 = (u - ctr_1);
    float sx_2 = (0.7 + (0.56 * hw_1));
    float sk_1 = ((hx_1 - 0.5) * 0.44);
    float2 wv_1 = float2(((dv_1.x * sx_2) + (dv_1.y * sk_1)), (dv_1.y / sx_2));
    float r_8 = (isLipid ? (0.12 + ((0.16 * hw_1) * hw_1)) : (0.18 + (0.2 * hw_1)));
    float rn_1 = (length(wv_1) / r_8);
    if ((rn_1 >= 1.05)) {
        return (0.0).xxxx;
    }
    float t_11 = max(0.0, (1.0 - (rn_1 * rn_1)));
    float lobe_1 = (pow(t_11, (isLipid ? 1.2 : 1.4)) * (0.68 + (0.55 * hy_1)));
    float2 nDir = (wv_1 / (max(length(wv_1), 0.0001)).xx);
    const float _e112 = sqr(clamp(dot(nDir, lightV), 0.0, 1.0));
    float crescent = (((smoothstep(0.42, 0.82, rn_1) * (1.0 - smoothstep(0.82, 1.05, rn_1))) * _e112) * (0.6 + (0.45 * hw_1)));
    float2 sd_5 = ((wv_1 - (lightV * (r_8 * 0.3))) / ((r_8 * 0.27)).xx);
    float s2_ = dot(sd_5, sd_5);
    const float _e145 = dfTri(((tSec * (0.35 + (0.55 * hx_1))) + (hw_1 * 2.9)));
    float tw = (0.78 + (0.35 * _e145));
    float glintMask = (smoothstep(0.4, 0.9, hw_1) * tw);
    float glint_1 = ((s2_ < 1.0) ? (((1.0 - s2_) * (1.0 - s2_)) * glintMask) : 0.0);
    float belly = (smoothstep(0.92, 0.22, rn_1) * (0.58 + (0.42 * hw_1)));
    return float4(lobe_1, crescent, glint_1, belly);
}

float4 dfOrgLobes(float2 qDeep, float2 qCort, float sc, float2 lightV_1, uint su_4, float keepP_1, bool isLipid_1, float2 wXY, float tSec_1)
{
    const float4 _e13 = dfOrgLobeLayer(((qDeep * sc) + (wXY * 0.34)), lightV_1, su_4, keepP_1, isLipid_1, tSec_1);
    float2 q2_ = float2(((qCort.x * 0.7986355) - (qCort.y * 0.601815)), ((qCort.x * 0.601815) + (qCort.y * 0.7986355)));
    const float4 _e45 = dfOrgLobeLayer((((q2_ * (sc * 1.18)) - (wXY * 0.24)) + float2(0.41, 0.67)), lightV_1, (su_4 ^ 1821285621u), (keepP_1 * 0.82), isLipid_1, (tSec_1 * 1.09));
    return max(_e13, _e45);
}

float4 dfOrganicFlow(float2 qDeep_1, float2 qCort_1, float sc_1, uint su_5, float2 wXY_1)
{
    float2 qw1_ = ((qDeep_1 * sc_1) + (wXY_1 * 0.85));
    float2 qw2_ = (((float2(((qCort_1.x * 0.7986355) - (qCort_1.y * 0.601815)), ((qCort_1.x * 0.601815) + (qCort_1.y * 0.7986355))) * (sc_1 * 1.65)) - (wXY_1 * 0.55)) + float2(3.7, -2.3));
    const float _e34 = dfValNoise(qw1_, su_5);
    const float _e37 = dfValNoise(qw2_, (su_5 ^ 2654435769u));
    float r1_ = (1.0 - abs(((2.0 * _e34) - 1.0)));
    float r2_ = (1.0 - abs(((2.0 * _e37) - 1.0)));
    float strand = ((((r1_ * r1_) * r1_) * 0.72) + (pow(r2_, 3.4) * 0.42));
    float node = pow((r1_ * r2_), 1.9);
    float nMix = ((0.64 * _e34) + (0.36 * _e37));
    float pocket = smoothstep(0.58, 0.22, nMix);
    float foamSepta = (smoothstep(0.45, 0.74, nMix) * (1.0 - (0.28 * smoothstep(0.76, 0.96, nMix))));
    return float4(strand, pocket, node, foamSepta);
}

float2 dfGrainCell(float2 u_1, float hSp, float zEff, float vis, float keepLam, float energyGain, float tailGain, float tSec_2, uint su_6, float spread, float sparklePow, float still)
{
    int2 ci_2 = naga_f2i32(floor(u_1));
    const uint _e24 = dfMixU((((asuint(ci_2.x) * 374761393u) ^ (asuint(ci_2.y) * 668265263u)) ^ su_6));
    if (((float((_e24 & 65535u)) * 1.5258789e-5) > keepLam)) {
        return (0.0).xx;
    }
    const uint _e35 = dfMixU((_e24 ^ 2654435769u));
    float rx = (float((_e24 >> 16u)) * 1.5258789e-5);
    float ry = (float((_e35 & 65535u)) * 1.5258789e-5);
    float v_13 = (float((_e35 >> 16u)) * 1.5258789e-5);
    float ph_2 = (((0.28 + (0.54 * rx)) * tSec_2) + ry);
    const float _e61 = dfTri(ph_2);
    const float _e66 = dfTri(((ph_2 * 1.13) + 0.25));
    float2 jit = ((0.11 * (1.0 - still)) * float2(_e61, _e66));
    float2 ctr_2 = (((float2(ci_2) + (0.5).xx) + ((float2(rx, ry) - (0.5).xx) * spread)) + jit);
    float2 dv_2 = ((u_1 - ctr_2) * hSp);
    float maxR = min((zEff * 2.1), (hSp * 0.34));
    float u2_ = (dot(dv_2, dv_2) / max((maxR * maxR), 1e-6));
    if ((u2_ >= 1.0)) {
        return (0.0).xx;
    }
    float w_5 = (1.0 - u2_);
    float v2_ = (v_13 * v_13);
    float v4_ = (v2_ * v2_);
    float v10_ = ((v4_ * v4_) * v2_);
    const float _e116 = dfTri(((tSec_2 * (0.45 + (0.85 * rx))) + (v_13 * 3.7)));
    float tw_1 = (1.0 + (((((1.0 - still) * sparklePow) * v4_) * 0.42) * _e116));
    float bell = (((((w_5 * w_5) * w_5) * vis) * energyGain) * tw_1);
    float bAmp = ((0.56 + (0.82 * v_13)) + (((6.8 * tailGain) + (8.5 * sparklePow)) * v10_));
    float isBig = smoothstep(0.76, 0.94, v_13);
    return float2(((bell * bAmp) * (1.0 - isBig)), ((bell * bAmp) * isBig));
}

float2 dfScatterCell(float2 q_17, float hWorld, float zWorld, float rPx, float rWorld, float lam, float tailGain_1, float tSec_3, uint su_7, bool twoLayer, float spread_1, float sparklePow_1)
{
    float meanL = (float)0;
    float2 out_ = (0.0).xx;

    float hBase = (hWorld / rWorld);
    float zBase = (zWorld / rWorld);
    float hPx0_ = (hBase * rPx);
    float lodOld = floor(max(0.0, log2((1.55 / max(hPx0_, 0.0001)))));
    float lod = floor(max(0.0, log2((4.0 / max(hPx0_, 0.0001)))));
    if ((lodOld > 4.0)) {
        return (0.0).xx;
    }
    float lodSc = exp2(lod);
    float lodOldSc = exp2(lodOld);
    float hSp_1 = (hBase * lodSc);
    const float _e39 = sqr((lodSc / lodOldSc));
    float zTrue = max((zBase * (1.0 + (0.3 * lodOld))), (0.54 / max(rPx, 1.0)));
    float zEff_1 = max(zTrue, (0.75 / max(rPx, 1.0)));
    float rOld = min((zTrue * 2.1), ((hBase * lodOldSc) * 0.25));
    const float _e67 = sqr(min((zEff_1 * 2.1), (hSp_1 * 0.34)));
    float pxK = ((rOld * rOld) / max(_e67, 1e-12));
    float still_1 = (1.0 - smoothstep(1.2, 3.5, ((zEff_1 * rPx) * 2.1)));
    float vis_1 = clamp(((((zBase * rPx) * (1.0 + (0.28 * lodOld))) - 0.12) / 0.34), 0.0, 1.0);
    if ((vis_1 <= 0.0)) {
        return (0.0).xx;
    }
    float rawLam = (lam * (1.0 + (0.65 * lodOld)));
    float keepLam_1 = min((rawLam * 0.62), 0.92);
    float energyGain_1 = ((((rawLam * 0.62) / max(keepLam_1, 0.0001)) * _e39) * pxK);
    float rG = min((zEff_1 * 2.1), (hSp_1 * 0.34));
    float sharp = smoothstep(0.9, 2.2, (rG * rPx));
    float meanAmp = (0.97 + (((6.8 * tailGain_1) + (8.5 * sparklePow_1)) / 11.0));
    float meanScale = ((((((vis_1 * energyGain_1) * meanAmp) * 0.7854) * rG) * rG) / (hSp_1 * hSp_1));
    meanL = (meanScale * keepLam_1);
    if ((sharp > 0.0)) {
        const float2 _e147 = dfGrainCell((q_17 / (hSp_1).xx), hSp_1, zEff_1, vis_1, keepLam_1, energyGain_1, tailGain_1, tSec_3, su_7, spread_1, sparklePow_1, still_1);
        out_ = _e147;
    }
    if (twoLayer) {
        float keepLam2_ = min((rawLam * 0.5), 0.88);
        float _e152 = meanL;
        meanL = (_e152 + (meanScale * keepLam2_));
        if ((sharp > 0.0)) {
            float2 q2_1 = float2(((q_17.x * 0.7986355) - (q_17.y * 0.601815)), ((q_17.x * 0.601815) + (q_17.y * 0.7986355)));
            float2 _e172 = out_;
            const float2 _e183 = dfGrainCell(((q2_1 / (hSp_1).xx) + float2(0.37, 0.61)), hSp_1, zEff_1, vis_1, keepLam2_, energyGain_1, tailGain_1, (tSec_3 * 1.07), (su_7 ^ 2246822507u), spread_1, sparklePow_1, still_1);
            out_ = (_e172 + _e183);
        }
    }
    float2 _e185 = out_;
    float _e187 = meanL;
    return ((_e185 * sharp) + float2((_e187 * (1.0 - sharp)), 0.0));
}

float4 cellColor(PO i_2, Particle p_12, uint kind_2, float far_2)
{
    float cover_2 = 0.0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    float membraneSD = 0.0;
    float2 q_18 = (0.0).xx;
    float sd_4 = 0.0;
    float2 own = (float2)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    float fill = 0.0;
    float plane = -1000000000.0;
    float planeSoft = 0.05;
    float cuts = 0.0;
    float2 squeezed = (0.0).xx;
    uint c_3 = 0u;
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    bool whole = false;
    uint j_5 = 0u;
    float2 uv_2 = (float2)0;
    float2 dir_3 = (float2)0;
    float radius_5 = (float)0;
    float cellSeed = (float)0;
    uint plan_2 = (uint)0;
    float ratio = (float)0;
    uint flags = (uint)0;
    bool local_21 = (bool)0;
    bool local_22 = (bool)0;
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    float osd = (float)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;
    bool local_32 = (bool)0;
    bool local_33 = (bool)0;
    bool local_34 = (bool)0;
    bool tail = false;
    bool local_35 = (bool)0;
    float2 motion_1 = (float2)0;
    bool local_36 = (bool)0;
    bool local_37 = (bool)0;
    float pressed = -1.0;
    bool local_38 = (bool)0;
    float wander = 0.0;
    bool local_39 = (bool)0;
    bool tailRange = false;
    bool local_40 = (bool)0;
    bool local_41 = (bool)0;
    bool local_42 = (bool)0;
    float2 motion_2 = (float2)0;
    bool local_43 = (bool)0;
    bool local_44 = (bool)0;
    bool local_45 = (bool)0;
    bool local_46 = (bool)0;
    bool local_47 = (bool)0;
    bool local_48 = (bool)0;
    float lc = 1.0;
    float lw = 0.0;
    float lt = 0.0;
    bool local_49 = (bool)0;
    bool local_50 = (bool)0;
    bool local_51 = (bool)0;
    bool local_52 = (bool)0;
    bool local_53 = (bool)0;
    float haze = 1.0;
    float rimPrism = 0.0;
    float ectoFade = 0.0;
    float along = 0.62;
    float microBead = 0.5;
    float memWob = 0.0;
    bool local_54 = (bool)0;
    float3 extraRgb = (0.0).xxx;
    float3 typeTint = (1.0).xxx;
    float typeTintK = 0.0;
    bool local_55 = (bool)0;
    bool local_56 = (bool)0;
    bool local_57 = (bool)0;
    bool local_58 = (bool)0;
    uint arch = (uint)0;
    bool local_59 = (bool)0;
    float2 vac = float2(1.0, 0.0);
    bool local_60 = (bool)0;
    bool local_61 = (bool)0;
    float hole = 0.0;
    float woundPale = 0.0;
    bool local_62 = (bool)0;
    bool local_63 = (bool)0;
    float hzn = (float)0;
    float scWeight = 1.0;
    float sparkleBoost = 0.28;
    float veil = 0.0;
    bool local_64 = (bool)0;
    bool local_65 = (bool)0;
    bool local_66 = (bool)0;
    bool local_67 = (bool)0;
    bool local_68 = (bool)0;
    bool local_69 = (bool)0;
    float2 oFine = (0.0).xx;
    bool local_70 = (bool)0;
    bool local_71 = (bool)0;
    bool local_72 = (bool)0;
    bool local_73 = (bool)0;
    bool local_74 = (bool)0;
    bool local_75 = (bool)0;
    bool local_76 = (bool)0;
    bool local_77 = (bool)0;
    bool local_78 = (bool)0;
    bool local_79 = (bool)0;
    bool local_80 = (bool)0;
    bool local_81 = (bool)0;
    bool local_82 = (bool)0;
    bool local_83 = (bool)0;
    bool local_84 = (bool)0;
    bool local_85 = (bool)0;
    float fw = (float)0;
    bool local_86 = (bool)0;
    float tail_1 = 0.0;
    float2 motion_3 = (float2)0;
    bool local_87 = (bool)0;
    bool local_88 = (bool)0;
    float3 finalRgb = (float3)0;
    bool local_89 = (bool)0;

    float _e8 = view.pointSize;
    const float _e10 = detailLOD(min(i_2.geom.x, _e8));
    const float _e12 = renderHash(p_12.id);
    float aa_3 = max(0.003, (0.75 / i_2.geom.x));
    uint myPlan = (i_2.shape & 255u);
    {
        float sleep = max(i_2.fx.x, 0.0);
        float novel = (SPECIAL_FX ? max(-(i_2.fx.x), 0.0) : 0.0);
        if (SPECIAL_FX) {
            local_9 = (i_2.fx.y > 0.0);
        } else {
            local_9 = false;
        }
        bool _e49 = local_9;
        float dying = (_e49 ? frac(i_2.fx.y) : 0.0);
        if (SPECIAL_FX) {
            local_10 = (i_2.fx.y >= 2.0);
        } else {
            local_10 = false;
        }
        bool _e60 = local_10;
        if (_e60) {
            local_11 = (i_2.fx.y < 3.0);
        } else {
            local_11 = false;
        }
        bool burst = local_11;
        uint sqBits = (SPECIAL_FX ? asuint(i_2.squash.w) : 0u);
        if (SPECIAL_FX) {
            local_12 = (i_2.fx.y > 0.0);
        } else {
            local_12 = false;
        }
        bool _e89 = local_12;
        uint ghHow = (_e89 ? naga_f2u32((i_2.fx.y - 1.0)) : 0u);
        if (SPECIAL_FX) {
            local_13 = (i_2.fx.y > 0.0);
        } else {
            local_13 = false;
        }
        bool _e102 = local_13;
        uint ghCause = (_e102 ? (sqBits & 15u) : 0u);
        if (SPECIAL_FX) {
            local_14 = (i_2.fx.y > 0.0);
        } else {
            local_14 = false;
        }
        bool _e112 = local_14;
        if (_e112) {
            local_15 = ((sqBits & 16u) != 0u);
        } else {
            local_15 = false;
        }
        bool ghEngulf = local_15;
        uint actMode = (SPECIAL_FX ? ((i_2.fx.y > 0.0) ? 0u : (sqBits & 15u)) : 0u);
        float still_2 = max(sleep, min(1.0, (dying * 4.0)));
        float2 s_22 = i_2.morph.xy;
        float2 pear_1 = i_2.morph.zw;
        const float _e143 = interiorLOD(i_2.geom.x);
        const float _e146 = fineLOD(i_2.geom.x);
        const bool _e147 = small();
        float fine = (_e147 ? 0.0 : _e146);
        float swell_1 = i_2.jelly.x;
        float pace_2 = i_2.jelly.y;
        float2 bend_2 = i_2.jelly.zw;
        float neckMax_1 = max(0.12, max(i_2.neck.x, max(i_2.neck.y, i_2.neck.z)));
        own = (i_2.uv / (swell_1).xx);
        if (SPECIAL_FX) {
            local_16 = burst;
        } else {
            local_16 = false;
        }
        bool _e181 = local_16;
        if (_e181) {
            local_17 = ghEngulf;
        } else {
            local_17 = false;
        }
        bool _e185 = local_17;
        if (_e185) {
            const float _e192 = atan2z(i_2.geom.w, i_2.geom.z);
            float sAng = (i_2.fx.w + _e192);
            float2 sAx = float2(cos(sAng), sin(sAng));
            float swT = smoothstep(0.05, 0.72, dying);
            float2 _e200 = own;
            float al = dot(_e200, sAx);
            float shrink = (1.0 + (1.35 * swT));
            float2 _e206 = own;
            own = ((((_e206 - (sAx * al)) * (1.0 + (0.85 * swT))) + ((sAx * al) * (1.0 - (0.25 * swT)))) * shrink);
        }
        float squashed = length(i_2.squash.xy);
        if ((squashed > 0.0)) {
            float2 axis = (i_2.squash.xy / (squashed).xx);
            float2 _e231 = own;
            float along_1 = dot(_e231, axis);
            float2 _e233 = own;
            own = (((_e233 - (axis * along_1)) * exp(-(squashed))) + ((axis * along_1) * exp(squashed)));
        }
        float2 _e254 = own;
        float2 _e255 = own;
        float2 toward = (_e254 / (max(length(_e255), 0.0001)).xx);
        uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
        bool loop_init_8 = true;
        while(true) {
            if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
            loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
            if (!loop_init_8) {
                uint _e393 = c_3;
                c_3 = (_e393 + 1u);
            }
            loop_init_8 = false;
            uint _e263 = c_3;
            if ((_e263 < 6u)) {
            } else {
                break;
            }
            {
                uint _e267 = c_3;
                uint _e272 = c_3;
                uint _e276 = c_3;
                uint word = ((_e276 < 3u) ? i_2.contact[min(uint(naga_mod(_e272, 3u)), 2u)] : i_2.contact2_[min(uint(naga_mod(_e267, 3u)), 2u)]);
                if (((word >> 31u) == 0u)) {
                    break;
                }
                bool kin = ((word & 1073741824u) != 0u);
                float ang = (float((word & 4095u)) * 0.0015339808);
                float t_12 = (float(((word >> 12u) & 1023u)) * 0.0024437928);
                float2 normal = float2(cos(ang), sin(ang));
                float push = (float(((word >> 22u) & 255u)) * 0.004705882);
                float x_8 = dot(i_2.uv, normal);
                if ((push > 0.0)) {
                    local_18 = (x_8 > 0.0);
                } else {
                    local_18 = false;
                }
                bool _e319 = local_18;
                if (_e319) {
                    float y_2 = dot(i_2.uv, float2(-(normal.y), normal.x));
                    float breadth = (sqrt((1.6 * push)) + 0.12);
                    float2 _e331 = squeezed;
                    squeezed = (_e331 + (normal * ((push * smoothstep(0.0, max(t_12, 0.05), x_8)) * (1.0 - smoothstep(breadth, ((1.8 * breadth) + 0.1), abs(y_2))))));
                }
                if (kin) {
                    local_19 = (i_2.tile.x > 0.0);
                } else {
                    local_19 = false;
                }
                bool _e363 = local_19;
                float level = (_e363 ? ((x_8 - t_12) - ((1.0 - i_2.tile.x) * 4.0)) : -1000.0);
                float _e366 = plane;
                if ((level > _e366)) {
                    plane = level;
                    planeSoft = (kin ? 0.05 : 0.18);
                }
                float _e371 = cuts;
                cuts = (_e371 + 1.0);
                if (kin) {
                    local_20 = (i_2.tile.x > 0.0);
                } else {
                    local_20 = false;
                }
                bool _e381 = local_20;
                if (_e381) {
                    float _e382 = fill;
                    fill = max(_e382, (smoothstep(0.15, 0.75, dot(toward, normal)) * smoothstep(0.0, 0.18, push)));
                }
            }
        }
        float2 _e395 = own;
        float2 _e396 = squeezed;
        own = (_e395 + (_e396 * ((1.0 - i_2.tile.x) / swell_1)));
        float _e404 = plane;
        float reach_1 = (_e404 + 0.09);
        uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
        bool loop_init_9 = true;
        while(true) {
            if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
            loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
            if (!loop_init_9) {
                uint _e1203 = j_5;
                j_5 = (_e1203 + 1u);
            }
            loop_init_9 = false;
            uint _e411 = j_5;
            if ((_e411 < 4u)) {
            } else {
                break;
            }
            {
                float2 _e414 = own;
                uv_2 = _e414;
                dir_3 = i_2.geom.zw;
                radius_5 = i_2.geom.x;
                cellSeed = _e12;
                plan_2 = myPlan;
                ratio = 1.0;
                flags = 0u;
                uint _e428 = j_5;
                if ((_e428 > 0u)) {
                    if (true) {
                        break;
                    }
                    if (true) {
                        uint _e439 = j_5;
                        local_21 = (_e439 == 1u);
                    } else {
                        local_21 = false;
                    }
                    bool _e443 = local_21;
                    if (_e443) {
                        float _e444 = membraneSD;
                        float _e446 = cuts;
                        whole = ((max(_e444, reach_1) + (0.04 * _e446)) < -(aa_3));
                    }
                    bool _e452 = whole;
                    if (_e452) {
                        break;
                    }
                    if ((i_2.tile.x >= 0.65)) {
                        break;
                    }
                    if (!((_e10 <= 0.0))) {
                        local_22 = (i_2.geom.x < 6.0);
                    } else {
                        local_22 = true;
                    }
                    bool _e467 = local_22;
                    if (!(_e467)) {
                        float _e471 = membraneSD;
                        local_23 = (_e471 > (neckMax_1 + aa_3));
                    } else {
                        local_23 = true;
                    }
                    bool _e475 = local_23;
                    if (!(_e475)) {
                        float _e479 = membraneSD;
                        local_24 = (_e479 < -0.45);
                    } else {
                        local_24 = true;
                    }
                    bool _e483 = local_24;
                    if (_e483) {
                        break;
                    }
                    uint _e487 = j_5;
                    flags = ((i_2.bondSeeds.y >> (5u * (_e487 - 1u))) & 31u);
                    uint _e494 = flags;
                    if ((_e494 == 31u)) {
                        break;
                    }
                    uint _e498 = j_5;
                    uint _e501 = i_2.bondOffset[min(uint((_e498 - 1u)), 2u)];
                    float2 offset = float2(f16tof32(_e501), f16tof32((_e501) >> 16));
                    uint _e504 = j_5;
                    uint _e507 = i_2.bondFrame[min(uint((_e504 - 1u)), 2u)];
                    float2 shape_5 = float2(f16tof32(_e507), f16tof32((_e507) >> 16));
                    ratio = shape_5.x;
                    uint _e511 = j_5;
                    float _e515 = ratio;
                    float blend = ((i_2.neck[min(uint((_e511 - 1u)), 3u)] * min(1.0, _e515)) * (1.0 - smoothstep(0.35, 0.65, i_2.tile.x)));
                    float _e527 = membraneSD;
                    if ((_e527 > (blend + aa_3))) {
                        continue;
                    }
                    float2 delta = (i_2.uv - offset);
                    float _e532 = ratio;
                    float bound = (((_e532 * 1.65) + blend) + (0.75 / i_2.geom.x));
                    if ((dot(delta, delta) > (bound * bound))) {
                        continue;
                    }
                    float _e544 = ratio;
                    uv_2 = (delta / (_e544).xx);
                    dir_3 = float2(cos(shape_5.y), sin(shape_5.y));
                    float _e552 = radius_5;
                    float _e553 = ratio;
                    radius_5 = (_e552 * _e553);
                    uint _e556 = i_2.bondSeeds.x;
                    uint _e558 = j_5;
                    uint _e571 = j_5;
                    cellSeed = ((_e571 == 3u) ? (float((i_2.bondSeeds.y >> 16u)) / 65535.0) : (float2(_e556 & 0xFFFF, _e556 >> 16) / 65535.0)[min(uint(min((_e558 - 1u), 1u)), 1u)]);
                    uint _e575 = flags;
                    plan_2 = _e575;
                }
                float2 _e576 = uv_2;
                float2 _e577 = dir_3;
                float _e578 = radius_5;
                float _e579 = cellSeed;
                uint _e580 = plan_2;
                float _e582 = asfloat(genomes.Load(144+kind_2*224));
                float _e584 = asfloat(genomes.Load(132+kind_2*224));
                float _e586 = asfloat(genomes.Load(180+kind_2*224));
                float _e588 = asfloat(genomes.Load(104+kind_2*224));
                uint _e592 = j_5;
                uint _e598 = j_5;
                const CellOutline _e603 = cellOutline(_e576, _e577, _e578, _e579, _e580, kind_2, float4(_e582, _e584, _e586, _e588), s_22, pace_2, ((_e592 == 0u) ? bend_2 : (0.0).xx), ((_e598 == 0u) ? pear_1 : (0.0).xx), float2(still_2, sleep));
                uint _e604 = j_5;
                if ((_e604 == 0u)) {
                    osd = _e603.sd;
                    float2 qL = _e603.q;
                    const float _e612 = atan2z(qL.y, qL.x);
                    if (SPECIAL_FX) {
                        local_25 = (actMode != 0u);
                    } else {
                        local_25 = false;
                    }
                    bool _e619 = local_25;
                    if (_e619) {
                        float actU = (float(((sqBits >> 4u) & 255u)) / 255.0);
                        float actAng = ((float(((sqBits >> 12u) & 255u)) / 256.0) * 6.2831855);
                        float cA = cos(actAng);
                        float sA = sin(actAng);
                        float2 pA = float2(((qL.x * cA) + (qL.y * sA)), ((-(qL.x) * sA) + (qL.y * cA)));
                        if ((actMode == 1u)) {
                            float env = sin((3.1415927 * clamp((actU / 0.88), 0.0, 1.0)));
                            if (!((myPlan <= 2u))) {
                                local_26 = (myPlan == 7u);
                            } else {
                                local_26 = true;
                            }
                            bool amoeboid = local_26;
                            float front = smoothstep(0.18, 0.85, pA.x);
                            const float _e678 = sqr(((pA.x - 0.42) / 0.36));
                            float sideSpread = (exp(-(_e678)) * smoothstep(0.18, 0.72, abs(pA.y)));
                            if (amoeboid) {
                                float _e687 = osd;
                                osd = (_e687 + (env * (((0.14 * front) * exp(((-(pA.y) * pA.y) * 2.6))) - (0.11 * sideSpread))));
                            } else {
                                float peri = ((0.052 * sin(((pA.x * 5.2) + ((actU * 6.2831855) * 2.4)))) * smoothstep(-0.6, 0.6, pA.x));
                                float _e719 = osd;
                                osd = (_e719 + (env * ((((0.12 * front) * exp(((-(pA.y) * pA.y) * 3.0))) - (0.055 * sideSpread)) + peri)));
                            }
                        } else {
                            if ((actMode == 2u)) {
                                float wrapEnv = sin((3.1415927 * clamp((actU / 0.92), 0.0, 1.0)));
                                float fullSwell = (smoothstep(0.18, 0.65, actU) * (1.0 - smoothstep(0.75, 1.0, actU)));
                                float frontWrap = (smoothstep(0.05, 0.75, pA.x) * (1.0 - smoothstep(0.35, 0.72, actU)));
                                const float _e770 = sqr(((pA.x - 0.22) / 0.55));
                                float lateralWrap = (exp(-(_e770)) * smoothstep(0.15, 0.85, abs(pA.y)));
                                float softCup = ((frontWrap * exp(((-(pA.y) * pA.y) * 3.8))) * 0.14);
                                float _e789 = osd;
                                osd = (_e789 + ((softCup - (wrapEnv * ((0.14 * lateralWrap) + (0.06 * smoothstep(-0.3, 0.5, pA.x))))) - (fullSwell * 0.11)));
                            } else {
                                if ((actMode == 3u)) {
                                    float tap = (smoothstep(0.0, 0.14, actU) * (1.0 - smoothstep(0.18, 0.52, actU)));
                                    float front_1 = (smoothstep(0.32, 0.9, pA.x) * exp(((-(pA.y) * pA.y) * 3.2)));
                                    float _e828 = osd;
                                    osd = (_e828 + ((tap * 0.13) * front_1));
                                } else {
                                    float env_1 = sin((3.1415927 * actU));
                                    float front_2 = smoothstep(0.2, 0.86, pA.x);
                                    const float _e845 = sqr(((pA.x - 0.36) / 0.4));
                                    float sideSpread_1 = (exp(-(_e845)) * smoothstep(0.18, 0.78, abs(pA.y)));
                                    float peri_1 = (0.048 * sin(((pA.x * 4.5) + ((actU * 6.2831855) * 2.5))));
                                    float _e865 = osd;
                                    osd = (_e865 + (env_1 * ((((0.15 * front_2) * exp(((-(pA.y) * pA.y) * 2.4))) - (0.09 * sideSpread_1)) + peri_1)));
                                }
                            }
                        }
                    }
                    if (SPECIAL_FX) {
                        local_27 = (dying > 0.0);
                    } else {
                        local_27 = false;
                    }
                    bool _e888 = local_27;
                    if (_e888) {
                        if (SPECIAL_FX) {
                            local_28 = burst;
                        } else {
                            local_28 = false;
                        }
                        bool _e893 = local_28;
                        if (_e893) {
                            local_29 = ghEngulf;
                        } else {
                            local_29 = false;
                        }
                        bool _e897 = local_29;
                        if (_e897) {
                            float cond = smoothstep(0.05, 0.55, dying);
                            float _e901 = osd;
                            osd = lerp(_e901, (length(qL) - 0.66), cond);
                        } else {
                            if (burst) {
                                local_30 = !(ghEngulf);
                            } else {
                                local_30 = false;
                            }
                            bool _e910 = local_30;
                            if (_e910) {
                                float swellT = (smoothstep(0.0, 0.16, dying) * (1.0 - smoothstep(0.22, 0.36, dying)));
                                float shud = (smoothstep(0.0, 0.05, dying) * (1.0 - smoothstep(0.18, 0.34, dying)));
                                float deflate = smoothstep(0.22, 0.78, dying);
                                const float2 _e932 = dirz(qL);
                                float flank = smoothstep(0.05, 0.88, dot(_e932, float2(cos(i_2.fx.w), sin(i_2.fx.w))));
                                float _e944 = osd;
                                osd = (_e944 + (((-0.095 * swellT) + ((shud * 0.026) * sin((((_e612 * 11.0) + (dying * 54.0)) + (_e12 * 19.0))))) + (deflate * ((0.13 * flank) + (0.036 * sin(((_e612 * 9.0) + (_e12 * 23.0))))))));
                            } else {
                                if ((ghHow == 2u)) {
                                    const float2 _e976 = dirz(qL);
                                    float biteSide = smoothstep(-0.2, 0.85, dot(_e976, float2(cos(i_2.fx.w), sin(i_2.fx.w))));
                                    float _e988 = osd;
                                    osd = (_e988 + (smoothstep(0.04, 0.8, dying) * (((0.22 * biteSide) + (0.042 * sin(((_e612 * 11.0) + (_e12 * 31.0))))) + (0.022 * sin(((_e612 * 19.0) + (_e12 * 7.0)))))));
                                } else {
                                    if (!(burst)) {
                                        float _e1015 = osd;
                                        osd = (_e1015 + (smoothstep(0.0, 0.7, dying) * ((0.04 * sin(((_e612 * 9.0) + (_e12 * 31.0)))) + (0.025 * sin(((_e612 * 19.0) + (_e12 * 7.0)))))));
                                        if ((ghCause == 8u)) {
                                            float sec = floor((((_e612 - (_e12 * 6.2831855)) * 0.7957747) + 0.5));
                                            float bh = frac((sin(((sec * 127.1) + (_e12 * 311.7))) * 43758.547));
                                            float ba_1 = (((sec + (0.25 * (bh - 0.5))) * 1.2566371) + (_e12 * 6.2831855));
                                            float bLocal = sin((3.1415927 * clamp((smoothstep(0.04, 0.88, dying) * (1.2 - (0.28 * bh))), 0.0, 1.0)));
                                            float2 bPos = (float2(cos(ba_1), sin(ba_1)) * (0.64 + (0.2 * bLocal)));
                                            float _e1089 = osd;
                                            const float _e1099 = smoothUnion(_e1089, (length((qL - bPos)) - ((0.18 + (0.1 * bh)) * bLocal)), 0.08);
                                            osd = _e1099;
                                        } else {
                                            if ((ghCause == 10u)) {
                                                float _e1102 = osd;
                                                osd = (_e1102 + ((0.018 * (1.0 - dying)) * abs(sin(((_e612 * 6.0) + (_e12 * 17.0))))));
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    if (true) {
                        local_31 = BITE_FX;
                    } else {
                        local_31 = true;
                    }
                    bool _e1123 = local_31;
                    if (_e1123) {
                        local_32 = (i_2.fx.z > 0.0);
                    } else {
                        local_32 = false;
                    }
                    bool _e1131 = local_32;
                    if (_e1131) {
                        float2 at_2 = (float2(cos(i_2.fx.w), sin(i_2.fx.w)) * 0.96);
                        float r_9 = ((0.17 * i_2.fx.z) + (((0.016 * i_2.fx.z) * i_2.fx.z) * sin(((_e612 * 13.0) + (_e12 * 41.0)))));
                        float _e1160 = osd;
                        const float _e1166 = smoothUnion(-(_e1160), (length((qL - at_2)) - r_9), 0.18);
                        osd = -(_e1166);
                    }
                    float _e1168 = osd;
                    float2 _e1169 = own;
                    float _e1175 = fill;
                    membraneSD = (lerp(_e1168, (length(_e1169) - 0.97), (i_2.tile.x * _e1175)) * swell_1);
                    float _e1179 = membraneSD;
                    sd_4 = _e1179;
                    q_18 = qL;
                } else {
                    float _e1181 = ratio;
                    float partnerSD = (_e603.sd * _e1181);
                    uint _e1184 = j_5;
                    float _e1188 = ratio;
                    float blend_1 = ((i_2.neck[min(uint((_e1184 - 1u)), 3u)] * min(1.0, _e1188)) * (1.0 - smoothstep(0.35, 0.65, i_2.tile.x)));
                    float _e1200 = sd_4;
                    const float _e1201 = smoothUnion(_e1200, partnerSD, blend_1);
                    sd_4 = _e1201;
                }
            }
        }
        float resolved = (smoothstep(0.7, 1.5, (i_2.geom.x * 0.018)) * fine);
        if ((resolved > 0.0)) {
            float _e1218 = asfloat(genomes.Load(144+kind_2*224));
            local_33 = (_e1218 > 0.05);
        } else {
            local_33 = false;
        }
        bool _e1222 = local_33;
        if (_e1222) {
            local_34 = (still_2 < 0.99);
        } else {
            local_34 = false;
        }
        bool swimmer = local_34;
        float _e1229 = membraneSD;
        bool hairRange = (_e1229 < (0.035 + (4.0 * (0.018 + aa_3))));
        float _e1237 = membraneSD;
        if ((_e1237 > (max(neckMax_1, (0.035 + (4.0 * (0.018 + aa_3)))) + (3.0 * aa_3)))) {
            if (false) {
                local_35 = swimmer;
            } else {
                local_35 = false;
            }
            bool _e1257 = local_35;
            if (_e1257) {
                const float2 _e1263 = localPoint((i_2.uv / (swell_1).xx), i_2.geom.zw);
                float _e1265 = asfloat(genomes.Load(144+kind_2*224));
                const float _e1268 = bodyAspect(s_22, _e1265, max(pace_2, 0.0));
                float _e1272 = asfloat(genomes.Load(144+kind_2*224));
                const float _e1275 = bodyAspect(s_22, _e1272, max(pace_2, 0.0));
                motion_1 = (_e1263 * float2((1.0 / _e1268), _e1275));
                float _e1280 = motion_1.y;
                float _e1282 = motion_1.x;
                const float _e1285 = bendShift2_(_e1282, bend_2.x, bend_2.y);
                motion_1.y = (_e1280 - _e1285);
                float _e1288 = motion_1.x;
                if ((_e1288 > -1.9)) {
                    float _e1294 = motion_1.x;
                    local_36 = (_e1294 < -0.6);
                } else {
                    local_36 = false;
                }
                bool _e1298 = local_36;
                if (_e1298) {
                    float _e1302 = motion_1.y;
                    local_37 = (abs(_e1302) < (0.148 + aa_3));
                } else {
                    local_37 = false;
                }
                bool _e1308 = local_37;
                tail = _e1308;
            }
            bool _e1309 = tail;
            if (!(_e1309)) {
                return float4(((i_2.col * far_2) * (1.0 - _e10)), ((far_2 * 0.7) * (1.0 - _e10)));
            }
        }
        float wanders = (false ? smoothstep(12.0, 24.0, i_2.geom.x) : 0.0);
        bool _e1335 = whole;
        if (!(_e1335)) {
            float _e1339 = plane;
            float _e1342 = sd_4;
            float _e1343 = planeSoft;
            local_38 = ((_e1339 + 0.09) >= min((_e1342 - _e1343), -0.15));
        } else {
            local_38 = false;
        }
        bool _e1349 = local_38;
        if (_e1349) {
            if (false) {
                local_39 = (wanders > 0.0);
            } else {
                local_39 = false;
            }
            bool _e1361 = local_39;
            if (_e1361) {
                float _e1369 = view.ppu;
                float _e1375 = view.linkR;
                float2 seamAt = ((p_12.pos + ((i_2.uv * i_2.geom.x) / (_e1369).xx)) * (6.0 / _e1375));
                const float _e1380 = cellGrain(seamAt, 0u);
                const float _e1386 = cellGrain((seamAt * 2.7), 1u);
                wander = (((0.06 * _e1380) + (0.03 * _e1386)) * wanders);
            }
            float _e1391 = plane;
            float _e1392 = wander;
            float cutAt = (_e1391 + _e1392);
            float _e1394 = pressed;
            pressed = max(_e1394, cutAt);
            float _e1396 = planeSoft;
            float _e1397 = sd_4;
            float _e1403 = planeSoft;
            float h_5 = (max((_e1396 - abs((_e1397 - cutAt))), 0.0) / _e1403);
            float _e1405 = sd_4;
            float _e1408 = planeSoft;
            sd_4 = (max(_e1405, cutAt) + (((h_5 * h_5) * _e1408) * 0.25));
        }
        float _e1414 = sd_4;
        float body_1 = (1.0 - smoothstep(-(aa_3), aa_3, _e1414));
        float _e1419 = asfloat(genomes.Load(144+kind_2*224));
        const float _e1422 = bodyAspect(s_22, _e1419, max(pace_2, 0.0));
        if (false) {
            local_40 = (body_1 <= 0.0);
        } else {
            local_40 = false;
        }
        bool _e1433 = local_40;
        if (_e1433) {
            local_41 = swimmer;
        } else {
            local_41 = false;
        }
        bool _e1437 = local_41;
        if (_e1437) {
            local_42 = !(hairRange);
        } else {
            local_42 = false;
        }
        bool _e1442 = local_42;
        if (_e1442) {
            const float2 _e1448 = localPoint((i_2.uv / (swell_1).xx), i_2.geom.zw);
            motion_2 = (_e1448 * float2((1.0 / _e1422), _e1422));
            float _e1455 = motion_2.y;
            float _e1457 = motion_2.x;
            const float _e1460 = bendShift2_(_e1457, bend_2.x, bend_2.y);
            motion_2.y = (_e1455 - _e1460);
            float _e1463 = motion_2.x;
            if ((_e1463 > -1.9)) {
                float _e1469 = motion_2.x;
                local_43 = (_e1469 < -0.6);
            } else {
                local_43 = false;
            }
            bool _e1473 = local_43;
            if (_e1473) {
                float _e1477 = motion_2.y;
                local_44 = (abs(_e1477) < (0.148 + aa_3));
            } else {
                local_44 = false;
            }
            bool _e1483 = local_44;
            tailRange = _e1483;
        }
        if (swimmer) {
            if (!((body_1 > 0.0))) {
                local_46 = hairRange;
            } else {
                local_46 = true;
            }
            bool _e1492 = local_46;
            if (!(_e1492)) {
                bool _e1496 = tailRange;
                local_47 = _e1496;
            } else {
                local_47 = true;
            }
            bool _e1498 = local_47;
            local_45 = _e1498;
        } else {
            local_45 = false;
        }
        bool appendages = local_45;
        if ((body_1 <= 0.0)) {
            local_48 = !(appendages);
        } else {
            local_48 = false;
        }
        bool _e1507 = local_48;
        if (_e1507) {
            return float4(((i_2.col * far_2) * (1.0 - _e10)), ((far_2 * 0.7) * (1.0 - _e10)));
        }
        float dim = (1.0 - (0.55 * dying));
        float _e1530 = asfloat(genomes.Load(152+kind_2*224));
        float photo_1 = clamp(_e1530, 0.0, 1.0);
        if (INTERIOR) {
            local_49 = SPECIAL_FX;
        } else {
            local_49 = false;
        }
        bool _e1539 = local_49;
        if (_e1539) {
            float _e1544 = view.interiorFrom;
            if (!((_e1544 < 0.0))) {
                local_51 = (novel > 0.0);
            } else {
                local_51 = true;
            }
            bool _e1553 = local_51;
            local_50 = _e1553;
        } else {
            local_50 = false;
        }
        bool _e1555 = local_50;
        if (!(_e1555)) {
            float _e1561 = view.interiorFrom;
            if ((_e1561 > 0.0)) {
                float _e1568 = view.interiorFrom;
                local_53 = (_e1568 < 100000000.0);
            } else {
                local_53 = false;
            }
            bool _e1572 = local_53;
            local_52 = _e1572;
        } else {
            local_52 = true;
        }
        bool _e1574 = local_52;
        float insides = float(_e1574);
        float shown = (smoothstep(10.0, 28.0, i_2.geom.x) * _e143);
        float nucleus = (smoothstep(6.0, 13.0, i_2.geom.x) * insides);
        float given = (max(shown, (0.36 * smoothstep(5.0, 13.0, i_2.geom.x))) * insides);
        float base_1 = lerp(0.12, 0.25, photo_1);
        float bodyFloor = lerp(lerp(0.2, 0.3, photo_1), base_1, shown);
        float side_2 = clamp((dot(i_2.uv, TO_LIGHT) * 1.5), -1.0, 1.0);
        if ((i_2.geom.x > 2.8)) {
            float calmRim = (1.0 - still_2);
            float _e1630 = sd_4;
            if ((abs(_e1630) < 0.13)) {
                if ((insides > 0.5)) {
                    local_54 = (i_2.geom.x > 6.0);
                } else {
                    local_54 = false;
                }
                bool _e1643 = local_54;
                if (_e1643) {
                    const uint _e1647 = pcgHash((p_12.id ^ 1367130551u));
                    float _e1650 = view.anim;
                    float _e1659 = view.anim;
                    float2 rip = (float2(sin(((_e1650 * 0.42) + (_e12 * 6.2831855))), cos(((_e1659 * 0.37) - (_e12 * 6.2831855)))) * (0.08 * calmRim));
                    float2 _e1670 = q_18;
                    const float4 _e1674 = dfNoise4_(((_e1670 * 3.8) + rip), _e1647);
                    along = clamp(((0.24 + (0.98 * _e1674.x)) + (0.24 * (_e1674.w - 0.5))), 0.1, 1.38);
                    microBead = _e1674.w;
                    float _e1702 = asfloat(genomes.Load(180+kind_2*224));
                    memWob = (false ? ((((_e1674.x - 0.5) * 0.0085) * smoothstep(14.0, 42.0, i_2.geom.x)) * (1.0 - (0.55 * _e1702))) : 0.0);
                } else {
                    float2 _e1714 = q_18;
                    along = abs(((frac((dot(_e1714, float2(1.9, 2.3)) + (_e12 * 3.1))) * 2.0) - 1.0));
                }
            }
            float _e1731 = asfloat(genomes.Load(180+kind_2*224));
            float wallStiff = clamp((((photo_1 * 0.72) + (_e1731 * 0.85)) + (i_2.tile.x * 0.45)), 0.0, 1.0);
            float baseW = lerp(0.0096, 0.0128, wallStiff);
            float _e1746 = along;
            float w_6 = max((baseW * (0.68 + (0.62 * _e1746))), (1.05 * aa_3));
            float wm = max(baseW, (1.05 * aa_3));
            const float _e1762 = sqr((0.95 + (0.95 * side_2)));
            float _e1763 = along;
            float litFlank = (_e1762 * (0.48 + (0.86 * _e1763)));
            float _e1773 = asfloat(genomes.Load(180+kind_2*224));
            float rimType = ((insides > 0.5) ? (lerp(0.94, 1.12, wallStiff) * (1.0 + (0.1 * clamp(_e1773, 0.0, 1.0)))) : 1.0);
            float rimK = ((0.715 * litFlank) * rimType);
            float code = floor(i_2.geom.y);
            float e8_ = floor((code * 0.015625));
            float edge_4 = (lerp(e8_, (code - (64.0 * e8_)), smoothstep(8.0, 18.0, i_2.geom.x)) * 0.04);
            float closeMem = (false ? (smoothstep(14.0, 38.0, i_2.geom.x) * insides) : 0.0);
            float take = ((((3.5 * edge_4) * wm) * rimType) * (1.0 + (closeMem * (0.14 + (0.18 * wallStiff)))));
            float ring = ((((1.0 - bodyFloor) * smoothstep(2.8, 3.5, i_2.geom.x)) * (1.0 - smoothstep(3.5, 7.0, i_2.geom.x))) * (1.0 - given));
            float wall_1 = ((max((2.0 * smoothstep(2.8, 12.0, i_2.geom.x)), (ring / take)) * (1.0 + (0.5 * novel))) * dim);
            float _e1865 = asfloat(genomes.Load(180+kind_2*224));
            float wall2_ = (((1.0 * max(clamp(_e1865, 0.0, 1.0), sleep)) * _e143) * dim);
            float _e1875 = pressed;
            float _e1876 = membraneSD;
            float flat = smoothstep(-(w_6), w_6, (_e1875 - _e1876));
            float _e1879 = sd_4;
            float _e1880 = memWob;
            float sEdge = (_e1879 + (_e1880 * (1.0 - flat)));
            const float _e1890 = insideBump(((sEdge + (w_6 * (1.0 - flat))) / w_6));
            float outerLine = (wall_1 * _e1890);
            const float _e1907 = insideBump(((sEdge + (w_6 * 3.1)) / (w_6 * 1.35)));
            float _e1909 = microBead;
            float innerWall = (((((closeMem * (1.0 - flat)) * wall_1) * (0.18 + (0.22 * wallStiff))) * _e1907) * (0.65 + (0.7 * _e1909)));
            float _e1918 = microBead;
            const float _e1928 = insideBump((((sEdge + ((_e1918 - 0.5) * 0.016)) + (4.6 * w_6)) / w_6));
            float cystLine = ((wall2_ * (1.0 - flat)) * _e1928);
            float line_ = (((outerLine + innerWall) + cystLine) * rimK);
            float _e1933 = sd_4;
            float _e1937 = sd_4;
            float ectoBand = (smoothstep(-0.11, -0.012, _e1933) * (1.0 - smoothstep(-0.014, 0.002, _e1937)));
            float _e1948 = microBead;
            float ectoVeil = (((((ectoBand * closeMem) * (1.0 - flat)) * (0.14 + (0.22 * _e1948))) * (0.55 + (0.65 * max(side_2, 0.0)))) * dim);
            const float _e1973 = sqr(((sEdge + (w_6 * 2.05)) / max((w_6 * 0.78), 0.0001)));
            float trough = (((closeMem * (1.0 - flat)) * exp(-(_e1973))) * (0.3 + (0.2 * wallStiff)));
            ectoFade = trough;
            haze = max(0.05, ((1.0 - (take * (wall_1 + wall2_))) + ((((3.5 * edge_4) * given) * (1.0 - bodyFloor)) * (0.045 + (0.018 * photo_1)))));
            float pw = (0.18 + (0.42 * shown));
            float rimWhite = (((outerLine * rimK) * (0.24 + (0.4 * shown))) + ((((innerWall + cystLine) * rimK) * pw) * 0.55));
            float _e2016 = haze;
            lc = (((_e2016 * (1.0 - trough)) + max(0.0, (line_ - rimWhite))) + (ectoVeil * 0.75));
            lw = (rimWhite + (ectoVeil * 0.28));
            rimPrism = (((((outerLine * 1.15) - (innerWall * 0.7)) * rimK) * side_2) * ((insides > 0.5) ? (0.22 * smoothstep(4.0, 14.0, i_2.geom.x)) : 0.0));
        }
        float calm = (1.0 - still_2);
        if ((body_1 > 0.0)) {
            if (!((given > 0.0))) {
                local_56 = (nucleus > 0.0);
            } else {
                local_56 = true;
            }
            bool _e2071 = local_56;
            local_55 = _e2071;
        } else {
            local_55 = false;
        }
        bool _e2073 = local_55;
        if (_e2073) {
            float _e2075 = asfloat(genomes.Load(144+kind_2*224));
            const float _e2077 = bodyAspect(s_22, _e2075, 0.0);
            float2 _e2078 = q_18;
            float2 gq = (_e2078 * float2(_e2077, (1.0 / _e2077)));
            float rpx = i_2.geom.x;
            float rho = clamp(length(gq), 0.0, 1.0);
            float rho2_ = (rho * rho);
            float _e2090 = sd_4;
            float edgeD = clamp(-(_e2090), 0.0, 1.0);
            uint _e2097 = asuint(genomes.Load(164+kind_2*224));
            const uint _e2101 = pcgHash((p_12.id ^ (_e2097 * 2654435769u)));
            if (false) {
                local_57 = (rpx < 7.5);
            } else {
                local_57 = true;
            }
            bool _e2112 = local_57;
            if (_e2112) {
                float _e2113 = haze;
                float shareS = (max((_e2113 - bodyFloor), 0.0) * given);
                float cphS = (_e12 * 6.2831855);
                float _e2124 = view.anim;
                float _e2131 = view.anim;
                float2 qS = ((gq * 2.6) + (float2(sin(((_e2124 * 0.55) + cphS)), cos(((_e2131 * 0.48) - cphS))) * (0.18 * calm)));
                const float _e2147 = dfValNoise((qS + float2((_e12 * 9.0), (_e12 * 17.0))), _e2101);
                float hollow = lerp(0.72, 1.34, ((rho2_ * 0.55) + (0.45 * _e2147)));
                float _e2156 = haze;
                float hznS = ((dim * (_e2156 - shareS)) * hollow);
                float spkS = (((0.52 + (1.85 * pow((max((_e2147 - 0.32), 0.0) / 0.68), 1.7))) * shareS) * dim);
                float _e2174 = lc;
                float _e2175 = haze;
                lc = (_e2174 + ((hznS - (dim * _e2175)) + (spkS * 0.78)));
                float _e2182 = lw;
                lw = (_e2182 + (spkS * 0.28));
                float _e2186 = lt;
                lt = (_e2186 + ((spkS * 0.22) - ((1.0 - hollow) * 0.12)));
            } else {
                float full = clamp(i_2.neck.w, 0.0, 1.2);
                float isNewborn = (SPECIAL_FX ? (1.0 - smoothstep(0.0, 0.1, p_12.age)) : 0.0);
                float ageOld = clamp((p_12.age * 0.025), 0.0, 1.0);
                float torp = i_2.tile.z;
                float coldSlow = (((1.0 - (0.9 * torp)) * (1.0 - (0.95 * sleep))) * (1.0 - (0.85 * dying)));
                const float _e2232 = cellTempo(p_12.id);
                float digT = (SPECIAL_FX ? (1.6 * _e2232) : 1.0);
                float mealAmt = (SPECIAL_FX ? ((i_2.tile.y < digT) ? (smoothstep(0.0, 0.08, i_2.tile.y) * (1.0 - smoothstep(0.45, 1.0, (i_2.tile.y / digT)))) : 0.0) : 0.0);
                if (true) {
                    local_58 = BITE_FX;
                } else {
                    local_58 = true;
                }
                bool _e2272 = local_58;
                float bite = (_e2272 ? clamp(i_2.fx.z, 0.0, 1.0) : 0.0);
                float metab = ((((0.48 + (0.52 * full)) + (0.48 * clamp(pace_2, 0.0, 1.0))) + (0.55 * mealAmt)) * coldSlow);
                float cph = (_e12 * 6.2831855);
                float crA = cos(cph);
                float srA = sin(cph);
                float2 qRot = float2(((gq.x * crA) - (gq.y * srA)), ((gq.x * srA) + (gq.y * crA)));
                float2 lightRot = float2(((-0.633 * crA) - (-0.774 * srA)), ((-0.633 * srA) + (-0.774 * crA)));
                float _e2317 = view.anim;
                float tSim = (_e2317 * (0.1 + (0.9 * coldSlow)));
                float s8_ = sin(((tSim * 0.58) + cph));
                float swAng = ((((0.42 * metab) * s8_) + ((0.3 * mealAmt) * cos(((tSim * 2.1) + cph)))) * (1.0 - rho));
                float csW = cos(swAng);
                float snW = sin(swAng);
                float scLive = (((1.0 + (0.35 * isNewborn)) / (1.0 + (0.28 * dying))) * (1.0 + ((0.05 * bite) * sin(((tSim * 14.0) + cph)))));
                float2 qSwirl = (float2(((qRot.x * csW) - (qRot.y * snW)), ((qRot.x * snW) + (qRot.y * csW))) * scLive);
                float2 flow1_ = (float2(sin((((qSwirl.y * 3.1) + (tSim * 0.72)) + cph)), cos((((qSwirl.x * 3.1) - (tSim * 0.64)) + cph))) * (0.068 * metab));
                float2 flow2_ = (float2(cos((((qRot.y * 4.4) - (tSim * 0.92)) - (cph * 1.3))), sin((((qRot.x * 4.4) + (tSim * 0.85)) + (cph * 1.3)))) * ((0.084 * metab) + (0.035 * mealAmt)));
                float2 qDeep_2 = ((qSwirl + (lightRot * (0.032 * edgeD))) + flow1_);
                float2 qCort_2 = ((qRot - (lightRot * (0.022 * edgeD))) + flow2_);
                float seamFade = smoothstep(0.006, 0.048, edgeD);
                float _e2435 = asfloat(genomes.Load(104+kind_2*224));
                float _e2437 = asfloat(genomes.Load(100+kind_2*224));
                float _e2439 = asfloat(genomes.Load(180+kind_2*224));
                const float4 _e2442 = dietWeights(photo_1, _e2435, _e2437, _e2439, i_2.tile.x);
                float tpProd = _e2442.x;
                float tpPred = _e2442.y;
                float tpTest = _e2442.z;
                float tpScav = _e2442.w;
                float tpGraz = max(0.0, (1.0 - (((tpProd + tpPred) + tpTest) + tpScav)));
                {
                    float cMax = max(i_2.col.x, max(i_2.col.y, i_2.col.z));
                    float cMin = min(i_2.col.x, min(i_2.col.y, i_2.col.z));
                    float colSat = ((cMax - cMin) / max(cMax, 0.0001));
                    typeTint = (((((tpGraz * float3(1.0, 0.96, 0.88)) + (tpProd * float3(0.88, 1.0, 0.68))) + (tpPred * float3(0.92, 0.97, 1.0))) + (tpScav * float3(0.98, 0.82, 0.66))) + (tpTest * float3(1.0, 0.86, 0.62)));
                    typeTintK = clamp(((((((tpGraz * 0.16) + (tpProd * 0.35)) + (tpPred * 0.2)) + (tpScav * 0.32)) + (tpTest * 0.35)) * colSat), 0.0, 0.38);
                }
                float cFreq = (4.5 * ((((tpGraz + tpProd) + tpPred) + (tpScav * 0.52)) + tpTest));
                float cExp = ((((((tpGraz * 2.0) + (tpProd * 0.25)) + tpPred) + (tpScav * 1.8)) + tpTest) * (1.0 + (2.0 * dying)));
                float interiorType = ((((tpGraz + tpProd) + (tpPred * 0.68)) + (tpScav * 0.92)) + (tpTest * 0.82));
                uint _e2555 = asuint(genomes.Load(164+kind_2*224));
                const uint _e2558 = pcgHash((_e2555 ^ 739982445u));
                float spRnd = (float((_e2558 & 65535u)) * 1.5258789e-5);
                float cellScale = (0.86 + (0.3 * frac((_e12 * 17.31))));
                float breath = (1.0 + ((0.14 * cos(((tSim * 0.58) + cph))) * coldSlow));
                float cellRich = (((0.86 + (0.3 * frac((_e12 * 31.73)))) * (1.0 - (0.28 * ageOld))) * breath);
                float spScale = ((0.78 + ((0.44 * float(((_e2558 >> 16u) & 65535u))) * 1.5258789e-5)) * cellScale);
                arch = naga_mod(_e2558, 7u);
                if ((photo_1 > 0.45)) {
                    uint pPick = naga_mod(_e2558, 5u);
                    arch = ((pPick == 4u) ? 6u : ((pPick == 3u) ? 3u : ((pPick == 2u) ? 2u : ((pPick == 1u) ? 1u : 0u))));
                } else {
                    float _e2630 = asfloat(genomes.Load(104+kind_2*224));
                    if ((_e2630 > 0.35)) {
                        uint hPick = naga_mod(_e2558, 5u);
                        arch = ((hPick == 4u) ? 5u : ((hPick == 3u) ? 4u : ((hPick == 2u) ? 3u : ((hPick == 1u) ? 1u : 0u))));
                    }
                }
                float densType = (((((tpGraz * 1.15) + (tpProd * 0.95)) + (tpPred * 0.42)) + (tpScav * 0.86)) + (tpTest * 0.95));
                float tailType = ((((tpGraz + (tpProd * 0.85)) + (tpPred * 4.2)) + (tpScav * 0.65)) + (tpTest * 0.9));
                float coarseCntX = (((((tpGraz * 0.85) + (tpProd * 2.8)) + (tpPred * 0.65)) + (tpScav * 1.6)) + (tpTest * 1.4));
                float coarseSzX = (((((tpGraz * 0.9) + (tpProd * 2.1)) + (tpPred * 1.35)) + (tpScav * 1.45)) + (tpTest * 1.2));
                float fineAmpX = (((((tpGraz * 1.2) + (tpProd * 0.42)) + (tpPred * 0.48)) + (tpScav * 0.85)) + tpTest);
                float spK = (0.76 + (0.48 * spRnd));
                float stateDens = ((0.55 + (0.95 * full)) * (1.0 - (0.55 * isNewborn)));
                float densBase = ((densType * spK) * stateDens);
                const float4 _e2734 = dfNoise4_((qDeep_2 * cFreq), _e2101);
                const float4 _e2740 = dfNoise4_((qCort_2 * (cFreq * 1.35)), (_e2101 ^ 610839777u));
                float fCort = _e2740.w;
                float2 gradD = ((_e2734.yz * 2.0) - (1.0).xx);
                if (false) {
                    local_59 = (rpx > 14.0);
                } else {
                    local_59 = false;
                }
                bool _e2768 = local_59;
                float relief3D = (_e2768 ? (clamp((-(dot(gradD, lightRot)) * 0.85), -0.55, 0.65) * smoothstep(14.0, 26.0, rpx)) : 0.0);
                float nClump = ((0.64 * _e2734.x) + (0.36 * fCort));
                float2 wXY_2 = float2((_e2734.x - 0.5), (fCort - 0.5));
                float clump = pow(clamp((0.18 + (2.05 * nClump)), 0.12, 2.25), cExp);
                float _e2793 = view.ppu;
                float rWorld_1 = max((rpx / max(_e2793, 0.0001)), 0.004);
                if (false) {
                    local_60 = (rpx > 12.0);
                } else {
                    local_60 = false;
                }
                bool _e2812 = local_60;
                if (_e2812) {
                    local_61 = (sleep < 0.7);
                } else {
                    local_61 = false;
                }
                bool _e2818 = local_61;
                if (_e2818) {
                    float vScale_1 = ((clamp((rWorld_1 / 0.08), 0.6, 2.2) * (((((tpGraz * 1.45) + (tpProd * 0.52)) + (tpPred * 0.85)) + (tpScav * 1.25)) + (tpTest * 0.45))) * (0.65 + (0.45 * full)));
                    float rVacLo = (((((tpGraz * 0.045) + (tpProd * 0.055)) + (tpPred * 0.1)) + (tpScav * 0.055)) + (tpTest * 0.045));
                    float rVacHi = (((((tpGraz * 0.11) + (tpProd * 0.095)) + (tpPred * 0.19)) + (tpScav * 0.13)) + (tpTest * 0.09));
                    float vacSwell = (clamp((1.55 - (0.55 * full)), 0.85, 1.6) * (1.0 + (1.5 * dying)));
                    const float2 _e2886 = dfVacuoles(qDeep_2, vScale_1, rVacLo, rVacHi, (_e2101 ^ 1515870810u), vacSwell);
                    vac = _e2886;
                }
                float vacVis = (false ? smoothstep(12.0, 22.0, rpx) : 0.0);
                float _e2897 = vac.x;
                float vacHole = lerp(1.0, _e2897, vacVis);
                float _e2901 = vac.y;
                float vacRim = (_e2901 * vacVis);
                float _e2903 = haze;
                float share = (max((_e2903 - bodyFloor), 0.0) * given);
                float stateBody = (lerp(1.0, (((0.84 + (0.22 * full)) * (1.0 - (0.3 * isNewborn))) * interiorType), shown) * (1.0 - (0.45 * dying)));
                float glassDepth = (false ? (1.0 - ((0.38 * smoothstep(16.0, 90.0, rpx)) * (1.0 - (0.3 * rho2_)))) : 1.0);
                float _e2943 = haze;
                float hz = (((_e2943 - share) * glassDepth) * clamp(stateBody, 0.35, 1.2));
                float pale = (((1.0 - photo_1) * 0.52) * shown);
                if ((nucleus > 0.0)) {
                    float2 _e2959 = q_18;
                    const float _e2963 = nucleusAt(_e2959, s_22, _e12, (i_2.shape & 255u), neckMax_1);
                    hole = ((nucleus * (1.0 - smoothstep(0.65, (1.1 + (aa_3 * 3.0)), _e2963))) * (0.36 + (0.24 * tpProd)));
                }
                float vacDark = lerp(0.45, 1.0, vacHole);
                float bodyMod = clamp(((0.84 + (0.36 * (nClump - 0.5))) + (relief3D * 0.34)), 0.55, 1.38);
                if (true) {
                    local_62 = BITE_FX;
                } else {
                    local_62 = true;
                }
                bool _e3002 = local_62;
                if (_e3002) {
                    local_63 = (bite > 0.02);
                } else {
                    local_63 = false;
                }
                bool _e3008 = local_63;
                if (_e3008) {
                    float2 wAt = (float2(cos(i_2.fx.w), sin(i_2.fx.w)) * 0.78);
                    float2 _e3018 = q_18;
                    float2 _e3020 = q_18;
                    woundPale = (exp((-(dot((_e3018 - wAt), (_e3020 - wAt))) / 0.16)) * bite);
                }
                float _e3031 = hole;
                float _e3037 = ectoFade;
                float _e3056 = woundPale;
                hzn = (((((((dim * hz) * vacDark) * bodyMod) * (1.0 - (0.36 * _e3031))) * (1.0 - (0.62 * _e3037))) * (1.0 - ((0.35 * sleep) * clamp((1.0 - (rho / 0.7)), 0.0, 1.0)))) * (1.0 - (0.42 * _e3056)));
                float vitSc = (((dim * (1.0 - (0.72 * sleep))) * (1.0 - (0.42 * dying))) * lerp(1.0, (0.78 + (0.36 * full)), shown));
                float _e3082 = hole;
                float gk = (((vitSc * share) * seamFade) * (1.0 - (0.32 * _e3082)));
                float heroVis = smoothstep(7.0, 18.0, rpx);
                float cloudCarry = ((((0.34 + (0.88 * pow(nClump, 1.35))) * (1.0 - (0.7 * shown))) * gk) * vacDark);
                float _e3104 = lc;
                lc = (_e3104 + (cloudCarry * (1.0 - (pale * 0.5))));
                float _e3111 = lw;
                lw = (_e3111 + ((cloudCarry * pale) * 0.5));
                if ((gk > 0.001)) {
                    float gGain = (((gk * (0.72 + (0.48 * shown))) * heroVis) * cellRich);
                    if (false) {
                        uint _e3133 = arch;
                        if ((_e3133 == 1u)) {
                            float _e3136 = hzn;
                            hzn = (_e3136 * ((0.62 + (0.34 * (1.0 - rho2_))) + (0.25 * relief3D)));
                            float _e3147 = lc;
                            lc = (_e3147 + ((max(relief3D, 0.0) * 0.42) * gGain));
                            float _e3154 = lw;
                            lw = (_e3154 + ((max(relief3D, 0.0) * 0.2) * gGain));
                            scWeight = 1.65;
                            sparkleBoost = 1.55;
                        } else {
                            float _e3163 = hzn;
                            hzn = (_e3163 * (0.9 + (0.26 * relief3D)));
                            scWeight = 1.48;
                            sparkleBoost = 0.45;
                        }
                    } else {
                        if (false) {
                            uint _e3177 = arch;
                            if ((_e3177 == 5u)) {
                                veil = (smoothstep(0.24, 0.78, ((0.62 * (wXY_2.x + 0.5)) + (0.38 * (wXY_2.y + 0.5)))) * (1.0 - (0.26 * rho2_)));
                            }
                            uint _e3199 = arch;
                            float lSc3_ = ((_e3199 == 3u) ? 4.25 : 2.75);
                            uint _e3205 = arch;
                            float lSc = (((_e3205 == 5u) ? 6.0 : lSc3_) * spScale);
                            uint _e3213 = arch;
                            uint _e3218 = arch;
                            uint lSalt = ((_e3218 == 5u) ? 2496678331u : ((_e3213 == 3u) ? 1575931501u : 1103515245u));
                            uint _e3244 = arch;
                            float _e3248 = veil;
                            uint _e3256 = arch;
                            float lKeep = ((_e3256 == 5u) ? clamp((0.18 + (0.4 * _e3248)), 0.12, 0.56) : ((_e3244 == 3u) ? clamp((0.22 + ((0.68 * smoothstep(0.3, 0.78, nClump)) * (0.65 + (0.45 * full)))), 0.14, 0.86) : clamp((0.5 + (0.24 * full)), 0.32, 0.82)));
                            uint _e3261 = arch;
                            const float4 _e3264 = dfOrgLobes(qDeep_2, qCort_2, lSc, lightRot, (_e2101 ^ lSalt), lKeep, (_e3261 != 2u), wXY_2, tSim);
                            uint _e3265 = arch;
                            if ((_e3265 == 2u)) {
                                float lobeMask = (_e3264.x * (0.76 + (0.48 * nClump)));
                                float _e3274 = hzn;
                                hzn = (_e3274 * (0.66 + (0.56 * lobeMask)));
                                float _e3280 = lc;
                                lc = (_e3280 + ((((lobeMask * 1.15) + (_e3264.y * 0.88)) + (_e3264.z * 0.42)) * gGain));
                                float _e3293 = lw;
                                lw = (_e3293 + (((_e3264.y * 0.42) + (_e3264.z * 0.75)) * gGain));
                                float _e3303 = lt;
                                lt = (_e3303 + ((((_e3264.z * 0.62) - (_e3264.y * 0.18)) + (relief3D * 0.22)) * gGain));
                                scWeight = 0.72;
                                sparkleBoost = 0.45;
                            } else {
                                uint _e3318 = arch;
                                if ((_e3318 == 3u)) {
                                    float _e3321 = hzn;
                                    hzn = (_e3321 * (lerp(1.0, 0.48, (_e3264.w * 0.72)) * (0.84 + (0.28 * (1.0 - rho2_)))));
                                    float _e3336 = lc;
                                    lc = (_e3336 + (((_e3264.x * 0.58) + (_e3264.y * 0.92)) * gGain));
                                    float _e3346 = lw;
                                    lw = (_e3346 + (((_e3264.y * 0.38) + (_e3264.z * 1.35)) * gGain));
                                    float _e3356 = lt;
                                    lt = (_e3356 + (((_e3264.z * 1.1) + (_e3264.y * 0.36)) * gGain));
                                    scWeight = 0.88;
                                    sparkleBoost = 0.68;
                                } else {
                                    float _e3368 = hzn;
                                    float _e3369 = veil;
                                    hzn = (_e3368 * (0.5 + (0.74 * _e3369)));
                                    float _e3375 = lc;
                                    float _e3376 = veil;
                                    lc = (_e3375 + (((((_e3376 * 0.98) + (_e3264.y * 0.62)) + (_e3264.z * 0.45)) + (max(relief3D, 0.0) * 0.35)) * gGain));
                                    float _e3394 = lw;
                                    float _e3395 = veil;
                                    lw = (_e3394 + ((((_e3395 * 0.32) + (_e3264.z * 1.1)) + (_e3264.y * 0.3)) * gGain));
                                    float _e3408 = lt;
                                    float _e3412 = veil;
                                    lt = (_e3408 + ((((_e3264.z * 0.68) - (_e3412 * 0.36)) + (relief3D * 0.28)) * gGain));
                                    scWeight = 0.68;
                                    sparkleBoost = 0.88;
                                }
                            }
                        } else {
                            if (false) {
                                uint _e3427 = arch;
                                float fSc = (((_e3427 == 6u) ? 3.8 : 3.2) * spScale);
                                uint _e3436 = arch;
                                uint fSalt = ((_e3436 == 6u) ? 1013904223u : 1799596469u);
                                const float4 _e3441 = dfOrganicFlow(qDeep_2, qCort_2, fSc, (_e2101 ^ fSalt), wXY_2);
                                uint _e3442 = arch;
                                if ((_e3442 == 4u)) {
                                    float ribbon = (_e3441.x * (0.76 + (0.52 * nClump)));
                                    float _e3451 = hzn;
                                    hzn = (_e3451 * (0.62 + (0.54 * (1.0 - (_e3441.y * 0.6)))));
                                    float _e3462 = lc;
                                    lc = (_e3462 + ((((ribbon * 0.95) + (_e3441.z * 0.72)) + (max(relief3D, 0.0) * 0.3)) * gGain));
                                    float _e3476 = lw;
                                    lw = (_e3476 + (((ribbon * 0.34) + (_e3441.z * 0.58)) * gGain));
                                    float _e3485 = lt;
                                    lt = (_e3485 + ((((_e3441.z * 0.44) - (ribbon * 0.24)) + (relief3D * 0.25)) * gGain));
                                    scWeight = 0.85;
                                    sparkleBoost = 0.52;
                                } else {
                                    float septa = (_e3441.w * (0.78 + (0.48 * nClump)));
                                    float _e3505 = hzn;
                                    hzn = (_e3505 * lerp(0.46, 1.14, (1.0 - (_e3441.y * 0.7))));
                                    float _e3515 = lc;
                                    lc = (_e3515 + ((((septa * 0.96) + (_e3441.x * 0.36)) + (max(relief3D, 0.0) * 0.28)) * gGain));
                                    float _e3529 = lw;
                                    lw = (_e3529 + (((septa * 0.32) + (_e3441.z * 0.42)) * gGain));
                                    float _e3538 = lt;
                                    lt = (_e3538 + (((_e3441.z * 0.36) - (_e3441.y * 0.24)) * gGain));
                                    scWeight = 0.92;
                                    sparkleBoost = 0.48;
                                }
                            } else {
                                uint _e3550 = arch;
                                switch(_e3550) {
                                    case 1u: {
                                        float _e3551 = hzn;
                                        hzn = (_e3551 * ((0.62 + (0.34 * (1.0 - rho2_))) + (0.25 * relief3D)));
                                        float _e3562 = lc;
                                        lc = (_e3562 + ((max(relief3D, 0.0) * 0.42) * gGain));
                                        float _e3569 = lw;
                                        lw = (_e3569 + ((max(relief3D, 0.0) * 0.2) * gGain));
                                        scWeight = 1.65;
                                        sparkleBoost = 1.55;
                                        break;
                                    }
                                    case 2u: {
                                        const float4 _e3590 = dfOrgLobes(qDeep_2, qCort_2, (2.75 * spScale), lightRot, (_e2101 ^ 1103515245u), clamp((0.5 + (0.24 * full)), 0.32, 0.82), false, wXY_2, tSim);
                                        float lobeMask_1 = (_e3590.x * (0.76 + (0.48 * nClump)));
                                        float _e3597 = hzn;
                                        hzn = (_e3597 * (0.66 + (0.56 * lobeMask_1)));
                                        float _e3603 = lc;
                                        lc = (_e3603 + ((((lobeMask_1 * 1.15) + (_e3590.y * 0.88)) + (_e3590.z * 0.42)) * gGain));
                                        float _e3616 = lw;
                                        lw = (_e3616 + (((_e3590.y * 0.42) + (_e3590.z * 0.75)) * gGain));
                                        float _e3626 = lt;
                                        lt = (_e3626 + ((((_e3590.z * 0.62) - (_e3590.y * 0.18)) + (relief3D * 0.22)) * gGain));
                                        scWeight = 0.72;
                                        sparkleBoost = 0.45;
                                        break;
                                    }
                                    case 3u: {
                                        float keepL = clamp((0.22 + ((0.68 * smoothstep(0.3, 0.78, nClump)) * (0.65 + (0.45 * full)))), 0.14, 0.86);
                                        const float4 _e3661 = dfOrgLobes(qDeep_2, qCort_2, (4.25 * spScale), lightRot, (_e2101 ^ 1575931501u), keepL, true, wXY_2, tSim);
                                        float _e3662 = hzn;
                                        hzn = (_e3662 * (lerp(1.0, 0.48, (_e3661.w * 0.72)) * (0.84 + (0.28 * (1.0 - rho2_)))));
                                        float _e3677 = lc;
                                        lc = (_e3677 + (((_e3661.x * 0.58) + (_e3661.y * 0.92)) * gGain));
                                        float _e3687 = lw;
                                        lw = (_e3687 + (((_e3661.y * 0.38) + (_e3661.z * 1.35)) * gGain));
                                        float _e3697 = lt;
                                        lt = (_e3697 + (((_e3661.z * 1.1) + (_e3661.y * 0.36)) * gGain));
                                        scWeight = 0.88;
                                        sparkleBoost = 0.68;
                                        break;
                                    }
                                    case 4u: {
                                        const float4 _e3713 = dfOrganicFlow(qDeep_2, qCort_2, (3.2 * spScale), (_e2101 ^ 1799596469u), wXY_2);
                                        float ribbon_1 = (_e3713.x * (0.76 + (0.52 * nClump)));
                                        float _e3720 = hzn;
                                        hzn = (_e3720 * (0.62 + (0.54 * (1.0 - (_e3713.y * 0.6)))));
                                        float _e3731 = lc;
                                        lc = (_e3731 + ((((ribbon_1 * 0.95) + (_e3713.z * 0.72)) + (max(relief3D, 0.0) * 0.3)) * gGain));
                                        float _e3745 = lw;
                                        lw = (_e3745 + (((ribbon_1 * 0.34) + (_e3713.z * 0.58)) * gGain));
                                        float _e3754 = lt;
                                        lt = (_e3754 + ((((_e3713.z * 0.44) - (ribbon_1 * 0.24)) + (relief3D * 0.25)) * gGain));
                                        scWeight = 0.85;
                                        sparkleBoost = 0.52;
                                        break;
                                    }
                                    case 5u: {
                                        float veil_1 = (smoothstep(0.24, 0.78, ((0.62 * (wXY_2.x + 0.5)) + (0.38 * (wXY_2.y + 0.5)))) * (1.0 - (0.26 * rho2_)));
                                        const float4 _e3799 = dfOrgLobes(qDeep_2, qCort_2, (6.0 * spScale), lightRot, (_e2101 ^ 2496678331u), clamp((0.18 + (0.4 * veil_1)), 0.12, 0.56), true, wXY_2, tSim);
                                        float _e3800 = hzn;
                                        hzn = (_e3800 * (0.5 + (0.74 * veil_1)));
                                        float _e3806 = lc;
                                        lc = (_e3806 + (((((veil_1 * 0.98) + (_e3799.y * 0.62)) + (_e3799.z * 0.45)) + (max(relief3D, 0.0) * 0.35)) * gGain));
                                        float _e3824 = lw;
                                        lw = (_e3824 + ((((veil_1 * 0.32) + (_e3799.z * 1.1)) + (_e3799.y * 0.3)) * gGain));
                                        float _e3837 = lt;
                                        lt = (_e3837 + ((((_e3799.z * 0.68) - (veil_1 * 0.36)) + (relief3D * 0.28)) * gGain));
                                        scWeight = 0.68;
                                        sparkleBoost = 0.88;
                                        break;
                                    }
                                    case 6u: {
                                        const float4 _e3855 = dfOrganicFlow(qDeep_2, qCort_2, (3.8 * spScale), (_e2101 ^ 1013904223u), wXY_2);
                                        float septa_1 = (_e3855.w * (0.78 + (0.48 * nClump)));
                                        float _e3862 = hzn;
                                        hzn = (_e3862 * lerp(0.46, 1.14, (1.0 - (_e3855.y * 0.7))));
                                        float _e3872 = lc;
                                        lc = (_e3872 + ((((septa_1 * 0.96) + (_e3855.x * 0.36)) + (max(relief3D, 0.0) * 0.28)) * gGain));
                                        float _e3886 = lw;
                                        lw = (_e3886 + (((septa_1 * 0.32) + (_e3855.z * 0.42)) * gGain));
                                        float _e3895 = lt;
                                        lt = (_e3895 + (((_e3855.z * 0.36) - (_e3855.y * 0.24)) * gGain));
                                        scWeight = 0.92;
                                        sparkleBoost = 0.48;
                                        break;
                                    }
                                    default: {
                                        float _e3907 = hzn;
                                        hzn = (_e3907 * (0.9 + (0.26 * relief3D)));
                                        scWeight = 1.48;
                                        sparkleBoost = 0.45;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                }
                float _e3915 = lc;
                float _e3916 = hzn;
                float _e3920 = haze;
                lc = (_e3915 + ((_e3916 * (1.0 - pale)) - (dim * _e3920)));
                float _e3924 = lw;
                float _e3925 = hzn;
                lw = (_e3924 + (_e3925 * pale));
                if ((gk > 0.001)) {
                    float _e3932 = scWeight;
                    local_64 = (_e3932 > 0.01);
                } else {
                    local_64 = false;
                }
                bool _e3936 = local_64;
                if (_e3936) {
                    float spreadType = clamp((0.68 * (1.0 - (0.65 * tpProd))), 0.22, 0.72);
                    float rho3_ = (rho2_ * rho);
                    float radialLaw = lerp((0.78 + (0.36 * rho3_)), (0.28 + (4.45 * rho3_)), clamp((tpTest * 1.25), 0.0, 1.0));
                    float lamBase = (((densBase * radialLaw) * clump) * (1.0 + (0.65 * vacRim)));
                    float lamCoarse = clamp(((0.22 * coarseCntX) * lamBase), 0.04, 1.48);
                    float lamFine = clamp((1.02 * lamBase), 0.08, 1.65);
                    if (false) {
                        if (true) {
                            if (true) {
                                uint _e3998 = arch;
                                if (!((_e3998 == 0u))) {
                                    uint _e4004 = arch;
                                    local_68 = (_e4004 == 1u);
                                } else {
                                    local_68 = true;
                                }
                                bool _e4008 = local_68;
                                local_67 = _e4008;
                            } else {
                                local_67 = false;
                            }
                            bool _e4010 = local_67;
                            local_66 = _e4010;
                        } else {
                            local_66 = true;
                        }
                        bool _e4012 = local_66;
                        local_65 = _e4012;
                    } else {
                        local_65 = false;
                    }
                    bool _e4014 = local_65;
                    if (_e4014) {
                        local_69 = (rpx > 14.0);
                    } else {
                        local_69 = false;
                    }
                    bool wantTwo = local_69;
                    float _e4033 = sparkleBoost;
                    const float2 _e4034 = dfScatterCell(qDeep_2, 0.0068, (0.00155 * coarseSzX), rpx, rWorld_1, (lamCoarse * 1.45), (tailType * (1.0 + (0.35 * ageOld))), tSim, (_e2101 ^ 324508639u), wantTwo, spreadType, _e4033);
                    if (true) {
                        if (false) {
                            if (true) {
                                local_72 = true;
                            } else {
                                local_72 = true;
                            }
                            bool _e4063 = local_72;
                            local_71 = _e4063;
                        } else {
                            local_71 = false;
                        }
                        bool _e4065 = local_71;
                        local_70 = _e4065;
                    } else {
                        local_70 = true;
                    }
                    bool allowFine = local_70;
                    if (allowFine) {
                        local_73 = (rpx > (wantTwo ? 15.0 : 22.0));
                    } else {
                        local_73 = false;
                    }
                    bool _e4075 = local_73;
                    if (_e4075) {
                        float _e4086 = sparkleBoost;
                        const float2 _e4089 = dfScatterCell(qCort_2, 0.0027, 0.00074, rpx, rWorld_1, (lamFine * 1.35), (tailType * 0.65), (tSim * 1.15), (_e2101 ^ 610839777u), wantTwo, spreadType, (_e4086 * 0.85));
                        oFine = _e4089;
                    }
                    float _e4091 = oFine.x;
                    float sFine = ((((_e4091 * fineAmpX) * 1.05) + (_e4034.x * 0.82)) * vacHole);
                    float _e4104 = oFine.y;
                    float sBig = (((_e4034.y * 1.25) + (_e4104 * 0.58)) * vacHole);
                    float _e4114 = scWeight;
                    float gGain_1 = (((gk * (0.72 + (0.68 * shown))) * _e4114) * cellRich);
                    float pigShare = clamp((0.46 + (0.34 * photo_1)), 0.34, 0.84);
                    uint _e4124 = arch;
                    if (true) {
                        local_74 = true;
                    } else {
                        local_74 = true;
                    }
                    bool _e4140 = local_74;
                    float isJewel = (_e4140 ? float((_e4124 == 1u)) : 0.0);
                    float _e4143 = lc;
                    lc = (_e4143 + ((((sFine * 1.05) * pigShare) + ((sBig * 0.92) * pigShare)) * gGain_1));
                    float _e4153 = lw;
                    lw = (_e4153 + ((((sFine * (0.88 + (0.55 * isJewel))) * (1.0 - pigShare)) + ((sBig * (0.52 + (0.85 * isJewel))) * (1.0 - pigShare))) * gGain_1));
                    float _e4173 = lt;
                    lt = (_e4173 + ((((sBig * (1.05 + (0.35 * isJewel))) - (sFine * 0.46)) * gGain_1) * (0.5 + (0.5 * shown))));
                }
                if (false) {
                    local_75 = (_e143 > 0.0);
                } else {
                    local_75 = false;
                }
                bool _e4198 = local_75;
                if (_e4198) {
                    local_76 = (rpx > 10.0);
                } else {
                    local_76 = false;
                }
                bool _e4204 = local_76;
                if (_e4204) {
                    float evK = (_e143 * seamFade);
                    if (SPECIAL_FX) {
                        local_77 = (mealAmt > 0.01);
                    } else {
                        local_77 = false;
                    }
                    bool _e4212 = local_77;
                    if (_e4212) {
                        float uM = (i_2.tile.y / digT);
                        float driftP = (1.0 - ((1.0 - uM) * (1.0 - uM)));
                        float2 vcPos = lerp(float2(0.54, (0.04 * (_e12 - 0.5))), float2(-0.04, (0.14 * (_e12 - 0.5))), driftP);
                        float2 _e4236 = q_18;
                        float2 vOff = (((_e4236 - vcPos) + (wXY_2 * 0.12)) + (wXY_2.yx * 0.06));
                        float vDist = length(vOff);
                        float phagPhase = ((1.0 - smoothstep(0.32, 0.78, uM)) * smoothstep(0.0, 0.06, i_2.tile.y));
                        float dispPhase = (smoothstep(0.24, 0.56, uM) * (1.0 - smoothstep(0.7, 1.0, uM)));
                        float vRad = max((0.22 * (0.42 + (0.58 * phagPhase))), 0.04);
                        float phagHole = (((1.0 - smoothstep(0.4, 1.02, (vDist / vRad))) * phagPhase) * evK);
                        const float _e4290 = sqr(((vDist - (vRad * 0.92)) / max((vRad * 0.16), 0.018)));
                        float vacRing = ((exp(-(_e4290)) * phagPhase) * evK);
                        float _e4295 = lc;
                        lc = (_e4295 * (1.0 - (0.48 * phagHole)));
                        float dispEnv = (((1.0 - smoothstep(0.2, 1.0, (vDist / (0.26 + (0.4 * uM))))) * smoothstep(0.3, 0.78, nClump)) * dispPhase);
                        float lysoMask = clamp(((phagHole * 1.18) + (dispEnv * 0.85)), 0.0, 1.0);
                        if (!((lysoMask > 0.02))) {
                            local_78 = (vacRing > 0.02);
                        } else {
                            local_78 = true;
                        }
                        bool _e4332 = local_78;
                        if (_e4332) {
                            float2 qChurn = ((qCort_2 * 1.15) + (float2(sin(((tSim * 2.6) + cph)), cos(((tSim * 2.3) - cph))) * 0.06));
                            const float2 _e4359 = dfScatterCell(qChurn, 0.0038, 0.00082, rpx, rWorld_1, (1.4 * lysoMask), 1.4, (tSim * 2.1), (_e2101 ^ 118708669u), false, 0.7, 0.9);
                            uint mcU = asuint(i_2.squash.z);
                            float3 mealRgb = ((mcU != 0u) ? ((float4(mcU & 0xFF, mcU >> 8 & 0xFF, mcU >> 16 & 0xFF, mcU >> 24) / 255.0).xyz * 1.65) : ((i_2.col * 1.18) + float3(0.1, 0.07, 0.03)));
                            const float3 _e4378 = cellWhite(mealRgb);
                            float3 digestTint = lerp(mealRgb, _e4378, 0.28);
                            float bolus = ((phagHole * (0.38 + (0.42 * nClump))) + (((_e4359.x * 0.55) + (_e4359.y * 0.95)) * lysoMask));
                            float _e4395 = lc;
                            lc = (_e4395 + ((bolus * ((mcU != 0u) ? 0.12 : 0.4)) * evK));
                            float _e4404 = lw;
                            lw = (_e4404 + ((((((_e4359.x * 0.3) + (_e4359.y * 0.48)) * lysoMask) * 0.48) + (vacRing * 0.38)) * evK));
                            float3 _e4420 = extraRgb;
                            const float3 _e4428 = cellWhite(mealRgb);
                            extraRgb = (_e4420 + ((((digestTint * bolus) * ((mcU != 0u) ? 0.88 : 0.36)) + ((_e4428 * vacRing) * 0.28)) * evK));
                        }
                    }
                    float sunV = i_2.tile.w;
                    if ((photo_1 > 0.15)) {
                        local_79 = (sunV > 0.05);
                    } else {
                        local_79 = false;
                    }
                    bool _e4444 = local_79;
                    if (_e4444) {
                        float _e4447 = view.anim;
                        float caustS = (0.5 + (0.5 * sin(((((_e4447 * 2.2) + cph) + (qRot.x * 6.0)) - (qRot.y * 5.0)))));
                        float pGlow = (((photo_1 * sunV) * ((0.16 * nClump) + (0.16 * caustS))) * evK);
                        float _e4472 = lc;
                        lc = (_e4472 + (pGlow * 0.68));
                        float3 _e4476 = extraRgb;
                        extraRgb = (_e4476 + ((float3(1.0, 0.95, 0.72) * pGlow) * 0.24));
                    }
                    if ((torp > 0.5)) {
                        float3 _e4487 = extraRgb;
                        extraRgb = (_e4487 + ((((float3(0.48, 0.84, 1.0) * (0.35 + (0.75 * nClump))) * (0.35 + (0.65 * rho2_))) * _e143) * 0.2));
                    }
                    if (SPECIAL_FX) {
                        local_80 = (dying > 0.02);
                    } else {
                        local_80 = false;
                    }
                    bool _e4512 = local_80;
                    if (_e4512) {
                        float3 _e4513 = extraRgb;
                        extraRgb = (_e4513 + ((((float3(0.86, 0.92, 1.0) * smoothstep(0.52, 0.9, nClump)) * dying) * _e143) * 0.28));
                    }
                    if (true) {
                        local_81 = BITE_FX;
                    } else {
                        local_81 = true;
                    }
                    bool _e4534 = local_81;
                    if (_e4534) {
                        local_82 = (bite > 0.02);
                    } else {
                        local_82 = false;
                    }
                    bool _e4540 = local_82;
                    if (_e4540) {
                        float2 bAt = (float2(cos(i_2.fx.w), sin(i_2.fx.w)) * 0.74);
                        float2 _e4550 = q_18;
                        float2 _e4552 = q_18;
                        float bNear = exp((-(dot((_e4550 - bAt), (_e4552 - bAt))) / 0.24));
                        float drain = ((bite * bNear) * _e143);
                        float _e4561 = lc;
                        lc = (_e4561 * (1.0 - (0.56 * drain)));
                        float _e4567 = lw;
                        lw = (_e4567 + ((0.14 * drain) * (0.45 + (0.55 * nClump))));
                        float rimStress = (((pow(bite, 2.2) * smoothstep(0.68, 0.96, rho)) * bNear) * 0.42);
                        float3 _e4585 = extraRgb;
                        extraRgb = (_e4585 + ((float3(0.96, 0.95, 0.88) * rimStress) * _e143));
                    }
                    if (SPECIAL_FX) {
                        if (!((novel > 0.02))) {
                            local_84 = (isNewborn > 0.05);
                        } else {
                            local_84 = true;
                        }
                        bool _e4604 = local_84;
                        local_83 = _e4604;
                    } else {
                        local_83 = false;
                    }
                    bool _e4606 = local_83;
                    if (_e4606) {
                        float br = (0.14 + (0.18 * (1.0 - isNewborn)));
                        float nucG = ((isNewborn * smoothstep((br * 1.4), (br * 0.45), rho)) * 0.38);
                        float3 _e4621 = extraRgb;
                        extraRgb = (_e4621 + ((float3(0.84, 0.95, 1.0) * ((((max(novel, (isNewborn * 0.55)) * exp((-(rho2_) * 3.0))) * (0.45 + (0.75 * nClump))) * 0.32) + nucG)) * _e143));
                    }
                    if ((i_2.tile.x > 0.15)) {
                        float _e4651 = pressed;
                        local_85 = (_e4651 > -0.18);
                    } else {
                        local_85 = false;
                    }
                    bool _e4655 = local_85;
                    if (_e4655) {
                        float _e4656 = pressed;
                        float _e4662 = view.anim;
                        float kinBand = (smoothstep(-0.18, -0.01, _e4656) * (0.55 + (0.45 * sin(((_e4662 * 0.9) + cph)))));
                        float3 _e4672 = extraRgb;
                        extraRgb = (_e4672 + (((((float3(1.0, 0.93, 0.72) * i_2.tile.x) * kinBand) * nClump) * _e143) * 0.24));
                    }
                }
            }
        }
        float even = ((body_1 * 0.33333) / frac(i_2.geom.y));
        float _e4692 = lw;
        fw = (even * _e4692);
        if (appendages) {
            local_86 = (body_1 < 1.0);
        } else {
            local_86 = false;
        }
        bool _e4700 = local_86;
        if (_e4700) {
            float _e4702 = q_18.y;
            float _e4704 = q_18.x;
            const float _e4705 = atan2z(_e4702, _e4704);
            float pcCilia = max(pace_2, 0.0);
            float ciliaTempo = lerp(0.72, 1.38, frac((_e12 * 7.31)));
            float ciliaSpeed = (((0.55 + (4.8 * pcCilia)) * ciliaTempo) * (1.0 - (0.82 * i_2.tile.z)));
            float _e4728 = view.anim;
            float beat = ((_e4728 * ciliaSpeed) + (_e12 * 6.2831855));
            float flank_1 = ((sin(_e4705) >= 0.0) ? 1.0 : -1.0);
            float mWave = (((_e4705 * 23.0) + sin(((_e4705 * 5.0) - (beat * flank_1)))) + ((bend_2.x * 2.2) * sin(_e4705)));
            float _e4753 = membraneSD;
            const float _e4759 = sqr(((_e4753 - 0.036) / (0.019 + aa_3)));
            float _e4773 = pressed;
            float hairs = (((exp(-(_e4759)) * pow(max(0.0, cos(mWave)), 7.0)) * (0.55 + (0.55 * pcCilia))) * (1.0 - smoothstep(-0.15, 0.0, _e4773)));
            if (false) {
                const float2 _e4790 = localPoint((i_2.uv / (swell_1).xx), i_2.geom.zw);
                motion_3 = (_e4790 * float2((1.0 / _e1422), _e1422));
                float _e4797 = motion_3.y;
                float _e4799 = motion_3.x;
                const float _e4802 = bendShift2_(_e4799, bend_2.x, bend_2.y);
                motion_3.y = (_e4797 - _e4802);
                float _e4805 = motion_3.x;
                float _e4813 = motion_3.x;
                float tailY = ((0.13 * sin(((_e4805 * 7.0) + beat))) * smoothstep(0.65, 1.6, -(_e4813)));
                float _e4822 = motion_3.y;
                float _e4830 = motion_3.x;
                float _e4837 = motion_3.x;
                tail_1 = (((1.0 - smoothstep(0.009, (0.018 + aa_3), abs((_e4822 - tailY)))) * smoothstep(0.6, 0.9, -(_e4830))) * (1.0 - smoothstep(1.55, 1.9, -(_e4837))));
            }
            float _e4846 = asfloat(genomes.Load(144+kind_2*224));
            float effSwim = (_e4846 * (1.0 - photo_1));
            float _e4851 = asfloat(genomes.Load(140+kind_2*224));
            bool anchored = (_e4851 < 0.32);
            uint _e4855 = asuint(genomes.Load(164+kind_2*224));
            const uint _e4858 = pcgHash((_e4855 ^ 2654435769u));
            if (!(anchored)) {
                local_87 = (effSwim > 0.22);
            } else {
                local_87 = false;
            }
            bool _e4865 = local_87;
            if (_e4865) {
                local_88 = (naga_mod(_e4858, 10u) < 3u);
            } else {
                local_88 = false;
            }
            bool _e4873 = local_88;
            float ciliateBoost = (_e4873 ? 1.38 : 1.0);
            float ciliaGain = (anchored ? 0.0 : (smoothstep(0.1, 0.55, effSwim) * ciliateBoost));
            float _e4897 = tail_1;
            float ap = (((resolved * (1.0 - body_1)) * (((0.2124 * hairs) * ciliaGain) + ((((pace_2 < 0.0) ? 0.0 : 0.295) * min(effSwim, 1.0)) * _e4897))) * (1.0 - still_2));
            float _e4904 = fw;
            fw = (_e4904 + ap);
            cellHairs = (ap * _e10);
        }
        cover_2 = body_1;
        float lum = dot(i_2.col, float3(0.2126, 0.7152, 0.0722));
        const float3 _e4915 = cellWhite(i_2.col);
        const float3 _e4917 = cellWhite(i_2.col);
        float3 _e4918 = typeTint;
        float _e4920 = typeTintK;
        float3 white = lerp(_e4915, (_e4917 * _e4918), _e4920);
        float _e4922 = lt;
        float _e4923 = rimPrism;
        float ltAll = (_e4922 + _e4923);
        float3 tint = (((lum * even) * ((ltAll > 0.0) ? GRAIN_WARM : GRAIN_COOL)) * abs(ltAll));
        float3 _e4934 = extraRgb;
        float3 evCol = ((_e4934 * max(lum, 0.05)) * even);
        float _e4940 = lc;
        float _e4945 = fw;
        finalRgb = ((((i_2.col * max(0.0, (even * _e4940))) + (white * max(0.0, _e4945))) + tint) + evCol);
        if (SPECIAL_FX) {
            local_89 = (dying > 0.02);
        } else {
            local_89 = false;
        }
        bool _e4959 = local_89;
        if (_e4959) {
            float3 _e4960 = finalRgb;
            float gLum = dot(_e4960, float3(0.2126, 0.7152, 0.0722));
            float3 _e4966 = finalRgb;
            finalRgb = lerp(_e4966, (gLum).xxx, ((0.45 * dying) * _e143));
        }
        float3 _e4974 = finalRgb;
        float _e4978 = cover_2;
        return float4(lerp((i_2.col * far_2), _e4974, _e10), lerp((far_2 * 0.7), _e4978, _e10));
    }
}

float4 ghostFinish(float4 cIn, PO i_3, Particle p_13)
{
    float4 c_4 = (float4)0;
    bool local_90 = (bool)0;
    float4 husk = (0.0).xxxx;

    uint how_1 = naga_f2u32((i_3.fx.y - 1.0));
    float t_13 = frac(i_3.fx.y);
    float _e15 = view.pointSize;
    const float _e17 = detailLOD(min(i_3.geom.x, _e15));
    float aa_4 = max(0.003, (0.75 / i_3.geom.x));
    uint ghBits = asuint(i_3.squash.w);
    uint dc = (ghBits & 15u);
    bool engulfed = ((ghBits & 16u) != 0u);
    c_4 = cIn;
    const float2 _e37 = localPoint(i_3.uv, i_3.geom.zw);
    float2 strikeDir = float2(cos(i_3.fx.w), sin(i_3.fx.w));
    if ((how_1 == 1u)) {
        if (engulfed) {
            float swallow = (1.0 - smoothstep(0.18, 0.72, t_13));
            float4 _e52 = c_4;
            c_4 = (_e52 * swallow);
        } else {
            float taut = ((smoothstep(0.0, 0.16, t_13) * (1.0 - smoothstep(0.2, 0.32, t_13))) * _e17);
            float _e69 = c_4.w;
            float rimBand_1 = (smoothstep(0.6, 0.94, length(_e37)) * _e69);
            float4 _e71 = c_4;
            float4 _e73 = c_4;
            const float3 _e75 = cellWhite(_e73.xyz);
            float _e82 = c_4.w;
            c_4 = float4((_e71.xyz + (_e75 * ((0.28 * taut) * rimBand_1))), _e82);
            float breach = smoothstep(0.2, 0.78, t_13);
            const float2 _e87 = dirz(_e37);
            float side_3 = dot(_e87, strikeDir);
            float breachCone = smoothstep((0.88 - (breach * 1.45)), (1.06 - (breach * 1.15)), side_3);
            const float _e103 = cellGrain((_e37 * 5.2), (p_13.id + 5u));
            float shred = (((0.44 * ((_e103 * 0.5) + 0.5)) + (0.34 * (1.0 - min(length(_e37), 1.0)))) + (0.22 * (1.0 - max(side_3, 0.0))));
            float hole_3 = max(((breachCone * smoothstep(0.2, 0.42, t_13)) * 0.9), smoothstep((shred - 0.08), (shred + 0.08), (breach * 1.16)));
            float4 _e139 = c_4;
            c_4 = (_e139 * (1.0 - hole_3));
        }
    } else {
        if ((how_1 == 2u)) {
            float biteSide_1 = smoothstep(-0.3, 0.85, dot(_e37, strikeDir));
            float clearWave = (smoothstep(0.02, 0.72, t_13) * (0.3 + (0.92 * biteSide_1)));
            const float _e162 = cellGrain((_e37 * 5.0), (p_13.id + 13u));
            float ragged = ((0.5 * ((_e162 * 0.5) + 0.5)) + (0.5 * (1.0 - min(length(_e37), 1.0))));
            float mask = (1.0 - smoothstep((ragged - 0.1), (ragged + 0.1), clearWave));
            float emptied = smoothstep(-0.22, 0.24, ((clearWave - ragged) + 0.22));
            float4 _e190 = c_4;
            float lumG = dot(_e190.xyz, float3(0.2126, 0.7152, 0.0722));
            float4 _e197 = c_4;
            float3 paleCol = lerp(_e197.xyz, (((lumG).xxx * float3(0.92, 0.96, 1.02)) * 0.58), ((0.68 * emptied) * _e17));
            float _e213 = c_4.w;
            c_4 = float4((paleCol * mask), (_e213 * mask));
        } else {
            if ((dc == 8u)) {
                float heat = ((smoothstep(0.0, 0.35, t_13) * (1.0 - smoothstep(0.65, 1.0, t_13))) * _e17);
                const float _e233 = cellGrain((_e37 * 8.5), (p_13.id + 31u));
                float coag = (0.5 + (0.5 * _e233));
                float4 _e238 = c_4;
                float4 _e240 = c_4;
                float _e253 = c_4.w;
                float _e260 = c_4.w;
                c_4 = float4(lerp(_e238.xyz, ((_e240.xyz * float3(1.18, 1.04, 0.86)) + ((float3(0.12, 0.09, 0.05) * coag) * _e253)), (0.52 * heat)), _e260);
            } else {
                if ((dc == 10u)) {
                    float frost = ((1.0 - smoothstep(0.55, 1.0, t_13)) * _e17);
                    const float _e275 = cellGrain((_e37 * 14.0), (p_13.id + 47u));
                    float glint_2 = smoothstep(0.65, 0.96, ((_e275 * 0.5) + 0.5));
                    float4 _e283 = c_4;
                    float4 _e289 = c_4;
                    float _e295 = c_4.w;
                    float _e306 = c_4.w;
                    float _e313 = c_4.w;
                    c_4 = float4(lerp(_e283.xyz, ((float3(0.72, 0.9, 1.0) * (dot(_e289.xyz, (0.33).xxx) + (0.1 * _e295))) + ((float3(0.18, 0.24, 0.3) * glint_2) * _e306)), (0.55 * frost)), _e313);
                }
            }
        }
    }
    const float _e315 = ghostFade(how_1, t_13);
    if ((how_1 == 1u)) {
        local_90 = engulfed;
    } else {
        local_90 = false;
    }
    bool _e324 = local_90;
    float w_7 = (_e324 ? smoothstep(0.52, 0.95, t_13) : _e315);
    if ((w_7 <= 0.0)) {
        float4 _e328 = c_4;
        return _e328;
    }
    float _e331 = view.pointSize;
    float hpx = max((_e331 * 0.62), 0.9);
    float2 huv = ((i_3.uv * i_3.geom.x) / (hpx).xx);
    const float _e343 = renderHash(p_13.id);
    float2 hdir = float2(cos((_e343 * 6.2831855)), sin((_e343 * 6.2831855)));
    const float3 _e351 = huskCol(p_13);
    if ((hpx <= 2.8)) {
        const float _e358 = spriteFalloff(huv, 12u);
        husk = float4((_e351 * _e358), (_e358 * 0.7));
    } else {
        float _e365 = view.pointSize;
        const float _e367 = detailLOD(min(hpx, _e365));
        const float2 _e368 = localPoint(huv, hdir);
        const float2 _e373 = huskLight(_e368, _e343, max(0.003, (0.75 / hpx)), hdir);
        const float _e375 = spriteFalloff(huv, 12u);
        husk = float4((_e351 * lerp(_e375, max(0.0, _e373.x), _e367)), (_e367 * _e373.y));
    }
    float4 _e384 = c_4;
    float4 _e385 = husk;
    return lerp(_e384, _e385, w_7);
}

Particle ConstructParticle(float2 arg0, float2 arg1, uint arg2, float arg3, float arg4, uint arg5, uint arg6, uint arg7) {
    Particle ret = (Particle)0;
    ret.pos = arg0;
    ret.vel = arg1;
    ret.kind = arg2;
    ret.energy = arg3;
    ret.age = arg4;
    ret.id = arg5;
    ret.col = arg6;
    ret.info = arg7;
    return ret;
}

float4 pointColor(PO i_4)
{
    bool local_91 = (bool)0;
    float4 c_5 = (float4)0;
    bool local_92 = (bool)0;
    bool local_93 = (bool)0;
    bool local_94 = (bool)0;
    float light = 0.0;
    uint j_6 = 0u;
    bool local_95 = (bool)0;

    const float _e5 = spriteFalloff(i_4.uv, (i_4.shape & 255u));
    if ((i_4.geom.x <= 2.8)) {
        return float4((i_4.col * _e5), (_e5 * 0.7));
    }
    Particle p_15 = ConstructParticle(asfloat(parts.Load2(i_4.index*40+0)), asfloat(parts.Load2(i_4.index*40+8)), asuint(parts.Load(i_4.index*40+16)), asfloat(parts.Load(i_4.index*40+20)), asfloat(parts.Load(i_4.index*40+24)), asuint(parts.Load(i_4.index*40+28)), asuint(parts.Load(i_4.index*40+32)), asuint(parts.Load(i_4.index*40+36)));
    uint kind_3 = (i_4.shape >> 8u);
    const bool _e22 = allowMatter();
    if (_e22) {
        local_91 = (kind_3 < FIRST_LIFE);
    } else {
        local_91 = false;
    }
    bool _e28 = local_91;
    if (_e28) {
        const float4 _e29 = matterColor(i_4, p_15, _e5);
        return _e29;
    }
    const float4 _e30 = cellColor(i_4, p_15, kind_3, _e5);
    c_5 = _e30;
    if (SPECIAL_FX) {
        local_92 = (i_4.fx.y > 0.0);
    } else {
        local_92 = false;
    }
    bool _e40 = local_92;
    if (_e40) {
        float4 _e41 = c_5;
        const float4 _e42 = ghostFinish(_e41, i_4, p_15);
        return _e42;
    }
    if (INTERIOR) {
        local_93 = SPECIAL_FX;
    } else {
        local_93 = false;
    }
    bool _e48 = local_93;
    if (_e48) {
        local_94 = (i_4.fx.x < 0.0);
    } else {
        local_94 = false;
    }
    bool _e56 = local_94;
    if (_e56) {
        float t_14 = (1.0 + i_4.fx.x);
        float _e65 = view.pointSize;
        const float _e67 = detailLOD(min(i_4.geom.x, _e65));
        float w_8 = max(0.065, (1.4 / i_4.geom.x));
        uint2 loop_bound_10 = uint2(4294967295u, 4294967295u);
        bool loop_init_10 = true;
        while(true) {
            if (all(loop_bound_10 == uint2(0u, 0u))) { break; }
            loop_bound_10 -= uint2(loop_bound_10.y == 0u, 1u);
            if (!loop_init_10) {
                uint _e193 = j_6;
                j_6 = (_e193 + 1u);
            }
            loop_init_10 = false;
            uint _e78 = j_6;
            if ((_e78 < 9u)) {
            } else {
                break;
            }
            {
                uint _e84 = j_6;
                const float _e88 = renderHash((((p_15.id * 9u) + _e84) + 311u));
                uint _e92 = j_6;
                const float _e96 = renderHash((((p_15.id * 9u) + _e92) + 733u));
                uint _e97 = j_6;
                float life_1 = ((t_14 - ((0.6 * (float(_e97) + _e88)) / 9.0)) / 0.33);
                if (!((life_1 <= 0.0))) {
                    local_95 = (life_1 >= 1.0);
                } else {
                    local_95 = true;
                }
                bool _e115 = local_95;
                if (_e115) {
                    continue;
                }
                float ang_1 = ((_e96 * 6.2831855) + (0.4 * life_1));
                float2 at_3 = (float2(cos(ang_1), sin(ang_1)) * ((0.65 + (0.2 * _e88)) + (0.35 * life_1)));
                float2 d_3 = (i_4.uv - at_3);
                float core_1 = exp((-(dot(d_3, d_3)) / ((w_8 * w_8) * 0.25)));
                float ax_2 = ((d_3.x * d_3.x) / (w_8 * w_8));
                float ay_1 = ((d_3.y * d_3.y) / (w_8 * w_8));
                float rays = (exp(((-(ax_2) * 16.0) - (ay_1 * 0.6))) + exp(((-(ay_1) * 16.0) - (ax_2 * 0.6))));
                float _e168 = view.time;
                float twinkle = (0.65 + (0.35 * sin(((_e168 * (9.0 + (6.0 * _e88))) + (_e96 * 40.0)))));
                float _e182 = light;
                light = (_e182 + (((core_1 + (0.4 * rays)) * sin((3.1415927 * life_1))) * twinkle));
            }
        }
        float _e195 = light;
        float glint_3 = (min(_e195, 1.5) * _e67);
        float4 _e199 = c_5;
        float _e207 = view.pointGain;
        c_5 = (_e199 + float4(((((i_4.col * 0.35) + ((0.65).xxx * _e207)) * glint_3) * 1.2), (min(glint_3, 1.0) * 0.4)));
    }
    float4 _e219 = c_5;
    return _e219;
}

float liveShare(PO i_5)
{
    bool local_96 = (bool)0;
    bool local_97 = (bool)0;

    if ((i_5.geom.x <= 2.8)) {
        uint _e9 = asuint(parts.Load(16+i_5.index*40));
        return float((_e9 >= FIRST_LIFE));
    }
    const bool _e13 = allowMatter();
    if (_e13) {
        local_96 = ((i_5.shape >> 8u) < FIRST_LIFE);
    } else {
        local_96 = false;
    }
    bool _e22 = local_96;
    if (_e22) {
        return 0.0;
    }
    if (false) {
        local_97 = (i_5.fx.y <= 0.0);
    } else {
        local_97 = true;
    }
    bool _e35 = local_97;
    if (_e35) {
        return 1.0;
    }
    const float _e45 = ghostFade(naga_f2u32((i_5.fx.y - 1.0)), frac(i_5.fx.y));
    return (1.0 - _e45);
}

PointOut ConstructPointOut(float4 arg0, float4 arg1) {
    PointOut ret = (PointOut)0;
    ret.all_ = arg0;
    ret.live = arg1;
    return ret;
}

PointOut pointLiveOut(PO i_6)
{
    bool local_98 = (bool)0;
    bool local_99 = (bool)0;

    const float4 _e1 = pointColor(i_6);
    const float _e2 = liveShare(i_6);
    uint _e5 = view.flags;
    float ts = (float((_e5 >> 16u)) * 1.5259022e-5);
    if ((ts > 0.0)) {
        local_98 = (_e2 >= 1.0);
    } else {
        local_98 = false;
    }
    bool _e18 = local_98;
    if (_e18) {
        float _e25 = view.pointSize;
        local_99 = (min(i_6.geom.x, _e25) >= 6.0);
    } else {
        local_99 = false;
    }
    bool smear = local_99;
    if (smear) {
        const float3 _e41 = cellWhite(i_6.col);
        float _e43 = cellHairs;
        const PointOut pointout = ConstructPointOut((float4((((i_6.col * (0.33333 / frac(i_6.geom.y))) * _e1.w) + (_e41 * _e43)), _e1.w) * ts), _e1);
        return pointout;
    }
    const PointOut pointout_1 = ConstructPointOut(_e1, (_e1 * _e2));
    return pointout_1;
}

PointOut fsPointRec(FragmentInput_fsPointRec fragmentinput_fspointrec)
{
    RecPO r = { float4(fragmentinput_fspointrec.pos.xyz, 1.0 / fragmentinput_fspointrec.pos.w), fragmentinput_fspointrec.uv_3, fragmentinput_fspointrec.rec };
    PO o = (PO)0;

    o.pos = r.pos;
    o.uv = r.uv;
    float4 _e11 = asfloat(pointRecR.Load4(16+r.rec*208));
    o.col = _e11.xyz;
    uint _e16 = asuint(pointRecR.Load(12+144+r.rec*208));
    o.shape = _e16;
    uint _e20 = asuint(pointRecR.Load(12+160+r.rec*208));
    o.index = _e20;
    float4 _e23 = asfloat(pointRecR.Load4(32+r.rec*208));
    o.geom = _e23;
    float4 _e26 = asfloat(pointRecR.Load4(48+r.rec*208));
    o.morph = _e26;
    if (NECKS) {
        uint4 _e30 = asuint(pointRecR.Load4(144+r.rec*208));
        o.bondOffset = _e30.xyz;
        uint4 _e34 = asuint(pointRecR.Load4(160+r.rec*208));
        o.bondFrame = _e34.xyz;
        uint _e39 = asuint(pointRecR.Load(12+176+r.rec*208));
        uint _e42 = asuint(pointRecR.Load(12+192+r.rec*208));
        o.bondSeeds = uint2(_e39, _e42);
        float4 _e46 = asfloat(pointRecR.Load4(112+r.rec*208));
        o.neck = _e46;
    } else {
        o.bondOffset = (0u).xxx;
        o.bondFrame = (0u).xxx;
        o.bondSeeds = uint2(0u, 32767u);
        float _e60 = asfloat(pointRecR.Load(12+112+r.rec*208));
        o.neck = float4(0.12, 0.12, 0.12, _e60);
    }
    uint4 _e67 = asuint(pointRecR.Load4(176+r.rec*208));
    o.contact = _e67.xyz;
    uint4 _e71 = asuint(pointRecR.Load4(192+r.rec*208));
    o.contact2_ = _e71.xyz;
    if (SPECIAL_FX) {
        float4 _e76 = asfloat(pointRecR.Load4(64+r.rec*208));
        o.squash = _e76;
        float4 _e79 = asfloat(pointRecR.Load4(128+r.rec*208));
        o.fx = _e79;
    } else {
        float4 _e82 = asfloat(pointRecR.Load4(64+r.rec*208));
        o.squash = float4(_e82.xy, 0.0, 0.0);
        float _e90 = asfloat(pointRecR.Load(0+128+r.rec*208));
        float _e97 = asfloat(pointRecR.Load(0+128+r.rec*208));
        float _e100 = asfloat(pointRecR.Load(8+128+r.rec*208));
        float _e103 = asfloat(pointRecR.Load(12+128+r.rec*208));
        o.fx = (BITE_FX ? float4(_e97, 0.0, _e100, _e103) : float4(_e90, 0.0, 0.0, 0.0));
    }
    float4 _e110 = asfloat(pointRecR.Load4(80+r.rec*208));
    o.jelly = _e110;
    float4 _e113 = asfloat(pointRecR.Load4(96+r.rec*208));
    o.tile = _e113;
    PO _e114 = o;
    const PointOut _e115 = pointLiveOut(_e114);
    const PointOut pointout_2 = _e115;
    return pointout_2;
}
