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

struct VO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

struct MurkRaw {
    float near[2];
    float mid;
    float far;
};

static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);

cbuffer post : register(b2) { Post post; }

struct FragmentInput_fsMurk {
    float2 uv : LOC0;
    float4 pos : SV_Position;
};

float hash12_(float2 p)
{
    float3 p3_ = (float3)0;

    p3_ = frac((float3(p.xyx) * 0.1031));
    float3 _e7 = p3_;
    float3 _e8 = p3_;
    float3 _e9 = p3_;
    p3_ = (_e7 + (dot(_e8, (_e9.yzx + (33.33).xxx))).xxx);
    float _e18 = p3_.x;
    float _e20 = p3_.y;
    float _e23 = p3_.z;
    return frac(((_e18 + _e20) * _e23));
}

float3 murkGen(uint phase)
{
    float _e3 = post.simTime;
    float clock = ((_e3 / 24.0) + (float(phase) * 0.5));
    float age = frac(clock);
    return float3(floor(clock), (1.0 - abs(((2.0 * age) - 1.0))), (age * 24.0));
}

float murkEdge(float density, float weight, float soft, float level)
{
    float width = (lerp(0.2, 0.08, weight) * soft);
    return (smoothstep((level - width), (level + width), density) * weight);
}

float2 postFlowAt(float2 p_1, float time)
{
    float2 v = (0.0).xx;
    uint k = 0u;

    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e41 = k;
            k = (_e41 + 1u);
        }
        loop_init = false;
        uint _e7 = k;
        if ((_e7 < 4u)) {
        } else {
            break;
        }
        {
            uint _e12 = k;
            float4 w = post.waves[_e12];
            uint _e20 = k;
            float ph = ((dot(w.xy, p_1) + (w.z * time)) + (float(_e20) * 1.7));
            float2 _e25 = v;
            v = (_e25 + (float2(w.y, -(w.x)) * ((cos(ph) * w.w) / max(length(w.xy), 0.0001))));
        }
    }
    float2 _e43 = v;
    return _e43;
}

float valueNoise(float2 p_2, float2 period)
{
    float2 cell = floor(p_2);
    float2 f = frac(p_2);
    float2 u_1 = ((f * f) * ((3.0).xx - (2.0 * f)));
    float2 a = (cell - (period * floor((cell / period))));
    float2 b = ((cell + (1.0).xx) - (period * floor(((cell + (1.0).xx) / period))));
    const float _e25 = hash12_(a);
    const float _e29 = hash12_(float2(b.x, a.y));
    const float _e35 = hash12_(float2(a.x, b.y));
    const float _e36 = hash12_(b);
    return lerp(lerp(_e25, _e29, u_1.x), lerp(_e35, _e36, u_1.x), u_1.y);
}

float murkDensity(float2 lc, float2 delta, float2 back, float depth, float cellW, float blur, float px, float2 seed)
{
    float2 u = (float2)0;

    float2 _e10 = post.world;
    float2 world = (_e10 * depth);
    float2 cells = max((1.0).xx, round((world / (cellW).xx)));
    float4 size = ((min((world.x / cells.x), (world.y / cells.y))).xxxx / float4(1.0, 3.0, 9.0, 27.0));
    float lam = max(blur, px);
    float4 w_1 = (float4(0.4, 0.3, 0.2, 0.1) * smoothstep((lam).xxxx, ((2.0 * lam)).xxxx, size));
    u = ((((((lc * depth) + delta) - (back * depth)) / world) * cells) + seed);
    float2 _e52 = u;
    float2 _e53 = u;
    const float _e57 = valueNoise((_e53 + (3.1).xx), cells);
    float2 _e58 = u;
    const float _e62 = valueNoise((_e58 + (7.7).xx), cells);
    u = (_e52 + ((0.35 * float2(_e57, _e62)) - (0.175).xx));
    float2 _e70 = u;
    const float _e71 = valueNoise(_e70, cells);
    float2 _e72 = u;
    const float _e77 = valueNoise((_e72 * 3.0), (cells * 3.0));
    float2 _e78 = u;
    const float _e83 = valueNoise((_e78 * 9.0), (cells * 9.0));
    float2 _e84 = u;
    const float _e89 = valueNoise((_e84 * 27.0), (cells * 27.0));
    float4 n = float4(_e71, _e77, _e83, _e89);
    return (0.5 + (dot((n - (0.5).xxxx), w_1) * sqrt((0.3 / max(dot(w_1, w_1), 0.01)))));
}

MurkRaw murk(float2 cam, float2 lc0_, float2 lc1_, float2 lc2_, float2 delta_1, float px_1)
{
    MurkRaw o = (MurkRaw)0;
    uint phase_1 = 0u;

    float _e9 = post.simTime;
    const float2 _e10 = postFlowAt((cam + delta_1), _e9);
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e100 = phase_1;
            phase_1 = (_e100 + 1u);
        }
        loop_init_1 = false;
        uint _e14 = phase_1;
        if ((_e14 < 2u)) {
        } else {
            break;
        }
        {
            uint _e17 = phase_1;
            const float3 _e18 = murkGen(_e17);
            float _e27 = post.simTime;
            const float2 _e32 = postFlowAt(((cam + delta_1) - (_e10 * (_e18.z * 0.5))), (_e27 - (_e18.z * 0.5)));
            float2 back_1 = (_e32 * _e18.z);
            uint _e38 = phase_1;
            float gen = ((_e18.x * 2.0) + float(_e38));
            const float _e51 = murkDensity(lc0_, delta_1, back_1, 0.93, 2.0, 0.14, (2.0 * px_1), float2((gen * 7.31), (gen * 3.17)));
            const float _e66 = murkDensity(lc1_, delta_1, back_1, 0.85, 4.0, 0.1, (3.0 * px_1), float2(((gen * 5.13) + 11.0), ((gen * 8.71) + 3.0)));
            const float _e81 = murkDensity(lc2_, delta_1, back_1, 0.76, 7.5, 0.7, (3.0 * px_1), float2(((gen * 2.39) + 29.0), ((gen * 6.07) + 17.0)));
            uint _e83 = phase_1;
            o.near[min(uint(_e83), 1u)] = _e51;
            float _e86 = o.mid;
            const float _e90 = murkEdge(_e66, _e18.y, 0.9, 0.58);
            o.mid = (_e86 + _e90);
            float _e93 = o.far;
            const float _e97 = murkEdge(_e81, _e18.y, 2.4, 0.61);
            o.far = (_e93 + _e97);
        }
    }
    MurkRaw _e102 = o;
    const MurkRaw murkraw = _e102;
    return murkraw;
}

float4 fsMurk(FragmentInput_fsMurk fragmentinput_fsmurk) : SV_Target0
{
    VO i = { float4(fragmentinput_fsmurk.pos.xyz, 1.0 / fragmentinput_fsmurk.pos.w), fragmentinput_fsmurk.uv };
    float2 _e3 = post.cam;
    float4 _e6 = post.murk;
    float4 _e10 = post.murk;
    float4 _e14 = post.murkB;
    float2 _e22 = post.res;
    float _e26 = post.ppu;
    float _e31 = post.ppu;
    const MurkRaw _e34 = murk(_e3, _e6.xy, _e10.zw, _e14.xy, (((i.uv - (0.5).xx) * _e22) / (_e26).xx), (4.0 / _e31));
    return float4(_e34.near[0], _e34.near[1], _e34.mid, _e34.far);
}
