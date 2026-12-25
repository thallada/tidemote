struct Frond {
    float2 c;
    float2 ax;
    float L;
    float W;
};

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

struct IceSeen {
    float sd;
    float rg;
    float reach;
    float share;
    float2 grad;
};

struct Bub {
    float2 c;
    float r;
    float focus;
    float4 e;
    float h;
    int _end_pad_0;
    int _end_pad_1;
    int _end_pad_2;
};

struct BubSet {
    uint n;
    int _pad1_0;
    int _pad1_1;
    int _pad1_2;
    Bub a;
    Bub b;
    Bub c;
    float reach;
    int _pad5_0;
    float2 flash;
};

struct BubGen {
    float2 back;
    float tau;
    float key;
    float win;
    int _end_pad_0;
};

struct Bubbles {
    float2 bend;
    float w;
    int _pad2_0;
    float3 light;
    int _end_pad_0;
};

struct PoolAt {
    float3 pd;
    int _pad1_0;
    IceSeen ic;
    int _pad2_0;
    int _pad2_1;
    float3 ice;
    int _pad3_0;
    float4 mud;
};

struct Lit {
    float3 k;
    float r;
    float lamp;
    float play;
    float shadow;
    int _end_pad_0;
};

struct CompVO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

static const float2 TO_LIGHT = float2(-0.633, -0.774);
static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);
static const float3 MUD_SHOW = float3(0.25, 0.5, 0.35);
static const float2 LAMP_L = float2(-0.5524, -0.8336);
static const float3 RIPPLE_SHEEN = float3(0.11, 0.123, 0.14);
static const float2 LIT_GROUND = float2(0.89, 1.225);
static const float2 LIT_CELL = float2(0.94, 1.21);
static const bool MICRO_SUSPENSION = false;
static const bool LEAN = false;
static const bool ICE = false;
static const bool HOT = false;

SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[0]];
Texture2D<float4> src : register(t1);
cbuffer post : register(b2) { Post post; }
Texture2D<float4> bloomTex : register(t3);
Texture2D<float4> stoneTex : register(t7);
Texture2D<float4> murkTex : register(t9);
Texture2D<float4> microTex : register(t10);
ByteAddressBuffer heatField : register(t11);
Texture2D<float4> liveTex : register(t12);
cbuffer stoneXf : register(b17) { float4 stoneXf; }
Texture2D<float4> mudCacheTex : register(t30);
Texture2D<float4> opticsTex : register(t26);
Texture2D<float4> fieldA : register(t18);
Texture2D<float4> fieldB : register(t19);
Texture2D<float4> fieldC : register(t28);
Texture2D<float4> iceTex : register(t29);

struct FragmentInput_fsComposite {
    float2 uv_7 : LOC0;
    float4 pos_7 : SV_Position;
};

float sqr(float x)
{
    return (x * x);
}

float atan2z(float y, float x_1)
{
    bool local_5 = (bool)0;

    if ((x_1 == 0.0)) {
        local_5 = (y == 0.0);
    } else {
        local_5 = false;
    }
    bool _e10 = local_5;
    return (_e10 ? 0.0 : atan2(y, x_1));
}

float2 rot2_(float2 v, float a)
{
    float c_16 = cos(a);
    float s_3 = sin(a);
    return float2(((c_16 * v.x) - (s_3 * v.y)), ((s_3 * v.x) + (c_16 * v.y)));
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

    float2 u_1 = ((p / world_1) * 6.2831855);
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
            s = (_e17 + (w[min(uint(_e18), 3u)].w * sin(((((w[min(uint(_e21), 3u)].x * u_1.x) + (w[min(uint(_e26), 3u)].y * u_1.y)) + (w[min(uint(_e32), 3u)].z * t)) + ph[min(uint(_e37), 3u)]))));
            float _e43 = n;
            uint _e44 = k;
            n = (_e43 + w[min(uint(_e44), 3u)].w);
        }
    }
    float _e51 = s;
    float _e54 = n;
    return smoothstep(0.35, 1.9, ((_e51 * 2.7) / max(_e54, 0.001)));
}

float duckHash(float x_2)
{
    float p_1 = (float)0;

    p_1 = frac((x_2 * 0.1031));
    float _e5 = p_1;
    float _e6 = p_1;
    p_1 = (_e5 * (_e6 + 33.33));
    float _e10 = p_1;
    float _e11 = p_1;
    float _e12 = p_1;
    p_1 = (_e10 * (_e11 + _e12));
    float _e15 = p_1;
    return frac(_e15);
}

Frond ConstructFrond(float2 arg0, float2 arg1, float arg2, float arg3) {
    Frond ret = (Frond)0;
    ret.c = arg0;
    ret.ax = arg1;
    ret.L = arg2;
    ret.W = arg3;
    return ret;
}

Frond frondOf(float4 lf, float4 lb, int k_1)
{
    Frond f = (Frond)0;

    float2 ax = float2(cos(lb.x), sin(lb.x));
    f = ConstructFrond(lf.xy, ax, lf.z, (lf.z * lb.z));
    if ((k_1 == int(0))) {
        Frond _e17 = f;
        const Frond frond = _e17;
        return frond;
    }
    float2 node = (lf.xy - ((ax * 0.7) * lf.z));
    float fk = float(k_1);
    float side = ((k_1 == int(2)) ? -1.0 : 1.0);
    const float _e34 = duckHash((lb.y + (fk * 3.1)));
    float back = (side * ((0.5 + (0.6 * _e34)) + ((k_1 == int(3)) ? 0.5 : 0.0)));
    const float2 _e47 = rot2_(-(ax), back);
    const float _e53 = duckHash((lb.y + (fk * 5.7)));
    const float _e60 = duckHash((lb.y + 9.3));
    float L = (lf.z * ((k_1 == int(3)) ? lerp(0.25, 0.4, _e60) : lerp(0.45, 0.85, _e53)));
    f.ax = _e47;
    f.L = L;
    const float _e77 = duckHash((lb.y + (fk * 7.9)));
    f.W = ((L * lb.z) * lerp(0.9, 1.05, _e77));
    f.c = (node + ((_e47 * 0.72) * L));
    Frond _e87 = f;
    const Frond frond_1 = _e87;
    return frond_1;
}

float3 frondAt(float2 p_2, Frond f_1, float2 world_2)
{
    float2 d_1 = (float2)0;

    d_1 = (p_2 - f_1.c);
    float2 _e6 = d_1;
    float2 _e7 = d_1;
    d_1 = (_e6 - (world_2 * round((_e7 / world_2))));
    float2 _e12 = d_1;
    float x_7 = (dot(_e12, f_1.ax) / f_1.L);
    float _e20 = d_1.y;
    float _e25 = d_1.x;
    float y_4 = (((f_1.ax.x * _e20) - (f_1.ax.y * _e25)) / f_1.L);
    float r = length(float2(x_7, ((y_4 * f_1.L) / (f_1.W * (1.0 + (0.12 * clamp(x_7, -1.0, 1.0)))))));
    return float3(x_7, y_4, ((r - 1.0) * f_1.W));
}

int naga_f2i32(float value) {
    return int(clamp(value, -2147483600.0, 2147483500.0));
}

float duckShade(float2 p_3, float4 lf_1, float4 lb_1, float2 world_3)
{
    float sh = 0.0;
    int k_2 = int(0);

    if ((lf_1.w <= 0.0)) {
        return 0.0;
    }
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            int _e28 = k_2;
            k_2 = asint(asuint(_e28) + asuint(int(1)));
        }
        loop_init_1 = false;
        int _e12 = k_2;
        if ((_e12 <= naga_f2i32(lb_1.w))) {
        } else {
            break;
        }
        {
            int _e16 = k_2;
            const Frond _e17 = frondOf(lf_1, lb_1, _e16);
            const float3 _e18 = frondAt(p_3, _e17, world_3);
            float _e19 = sh;
            sh = max(_e19, (1.0 - smoothstep(-1.2, 1.2, _e18.z)));
        }
    }
    float _e31 = sh;
    return (lf_1.w * _e31);
}

float3 scene(float2 uv_1)
{
    float4 t_5 = src.SampleLevel(samp, uv_1, 0.0);
    return (t_5.xyz / (max(1.0, t_5.w)).xxx);
}

float hash12_(float2 p_4)
{
    float3 p3_ = (float3)0;

    p3_ = frac((float3(p_4.xyx) * 0.1031));
    float3 _e7 = p3_;
    float3 _e8 = p3_;
    float3 _e9 = p3_;
    p3_ = (_e7 + (dot(_e8, (_e9.yzx + (33.33).xxx))).xxx);
    float _e18 = p3_.x;
    float _e20 = p3_.y;
    float _e23 = p3_.z;
    return frac(((_e18 + _e20) * _e23));
}

float vnoise(float2 p_5)
{
    float2 c_17 = floor(p_5);
    float2 f_6 = frac(p_5);
    float2 w_2 = ((f_6 * f_6) * ((3.0).xx - (2.0 * f_6)));
    const float _e10 = hash12_(c_17);
    const float _e15 = hash12_((c_17 + float2(1.0, 0.0)));
    const float _e22 = hash12_((c_17 + float2(0.0, 1.0)));
    const float _e27 = hash12_((c_17 + float2(1.0, 1.0)));
    return lerp(lerp(_e10, _e15, w_2.x), lerp(_e22, _e27, w_2.x), w_2.y);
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

float3 murkLayers(float4 t_1)
{
    const float3 _e3 = murkGen(0u);
    const float _e7 = murkEdge(t_1.x, _e3.y, 1.5, 0.6);
    const float3 _e10 = murkGen(1u);
    const float _e14 = murkEdge(t_1.y, _e10.y, 1.5, 0.6);
    return float3((_e7 + _e14), t_1.z, t_1.w);
}

float murkSeen(float3 l_2)
{
    return dot(l_2, MUD_SHOW);
}

float2 postFlowAt(float2 p_6, float time)
{
    float2 v_1 = (0.0).xx;
    uint k_3 = 0u;

    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e41 = k_3;
            k_3 = (_e41 + 1u);
        }
        loop_init_2 = false;
        uint _e7 = k_3;
        if ((_e7 < 4u)) {
        } else {
            break;
        }
        {
            uint _e12 = k_3;
            float4 w_3 = post.waves[_e12];
            uint _e20 = k_3;
            float ph_1 = ((dot(w_3.xy, p_6) + (w_3.z * time)) + (float(_e20) * 1.7));
            float2 _e25 = v_1;
            v_1 = (_e25 + (float2(w_3.y, -(w_3.x)) * ((cos(ph_1) * w_3.w) / max(length(w_3.xy), 0.0001))));
        }
    }
    float2 _e43 = v_1;
    return _e43;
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

float4 lensScene(float2 uv_2, float2 q, float2 wp_1, float2 pos, float k_4, float dh)
{
    float3 c_1 = (float3)0;
    float blur = (float)0;
    float spread_1 = 0.0;
    float deep = 0.0;
    float bare = 1.0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    float3 b_1 = (0.0).xxx;
    float wsum = 0.0;
    int t_2 = int(0);
    float w_1 = (float)0;
    bool local_8 = (bool)0;

    float _e10 = post.res.x;
    float _e14 = post.res.y;
    const float _e16 = sqr((_e10 / _e14));
    float fr2_ = (dot(q, q) / (_e16 + 1.0));
    float _e23 = post.res.y;
    float2 _e29 = post.res;
    float2 px_1 = ((((k_4 * _e23) / 1000.0)).xx / _e29);
    float2 ca = (((q * fr2_) * 0.35) * px_1);
    const float3 _e37 = scene((uv_2 + ca));
    const float3 _e39 = scene(uv_2);
    const float3 _e42 = scene((uv_2 - ca));
    c_1 = float3(_e37.x, _e39.y, _e42.z);
    float _e53 = post.look[3].x;
    float rim = ((_e53 > 0.0) ? smoothstep(0.55, 1.0, fr2_) : 0.0);
    blur = (rim * 1.5);
    float _e70 = post.res.x;
    float _e74 = post.world.x;
    float _e79 = post.res.y;
    float _e83 = post.world.y;
    float start = max(80.0, (2.0 * max((_e70 / _e74), (_e79 / _e83))));
    float _e96 = post.look[3].x;
    float shallow = max((0.6 * rim), _e96);
    if ((shallow > 0.0)) {
        float _e104 = post.ppu;
        local_6 = (_e104 > start);
    } else {
        local_6 = false;
    }
    bool _e107 = local_6;
    if (_e107) {
        float curve = (0.15 * fr2_);
        float edge = smoothstep(0.06, 0.22, curve);
        float _e116 = post.ppu;
        float wave = (smoothstep(0.06, 0.22, (((abs(dh) * _e116) / 200.0) + curve)) - edge);
        float _e129 = post.ppu;
        float near = smoothstep(start, (start * 4.0), _e129);
        float _e131 = blur;
        float _e137 = post.look[3].z;
        blur = (_e131 + ((((shallow * edge) + (_e137 * wave)) * near) * 4.5));
        float2 st = float2(NagaDimensions2D(stoneTex));
        float4 pq = stoneTex.Load(int3(naga_f2i32(clamp((uv_2 * st), (0.0).xx, (st - (1.0).xx))), int(0)));
        float sa = pq.w;
        bare = (1.0 - pq.x);
        if ((sa > 1.0)) {
            float _e166 = bare;
            local_7 = (_e166 > 0.0);
        } else {
            local_7 = false;
        }
        bool _e170 = local_7;
        if (_e170) {
            float below = (1.0 - clamp(((sa - 1.27) / 0.49), 0.0, 1.0));
            float _e184 = post.look[3].x;
            float _e193 = post.ppu;
            float pileBlur = (((_e184 * smoothstep(0.2, 0.8, below)) * smoothstep(start, (start * 2.5), _e193)) * 9.6);
            float _e198 = blur;
            blur = (_e198 + pileBlur);
            if ((pileBlur > 0.5)) {
                deep = sa;
            }
        }
    }
    float _e202 = blur;
    if (((_e202 * k_4) > 0.3)) {
        const float _e206 = hash12_(pos);
        float turn = (_e206 * 6.2831855);
        float _e209 = blur;
        int n_4 = (((_e209 * k_4) > 3.0) ? int(12) : int(8));
        uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
        bool loop_init_3 = true;
        while(true) {
            if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
            loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
            if (!loop_init_3) {
                int _e297 = t_2;
                t_2 = asint(asuint(_e297) + asuint(int(1)));
            }
            loop_init_3 = false;
            int _e223 = t_2;
            if ((_e223 < n_4)) {
            } else {
                break;
            }
            {
                int _e225 = t_2;
                float a_1 = (turn + (float(_e225) * 2.39996));
                int _e233 = t_2;
                float _e241 = blur;
                float2 tq = (uv_2 + (((float2(cos(a_1), sin(a_1)) * sqrt(((float(_e233) + 0.5) / float(n_4)))) * _e241) * px_1));
                float4 s_4 = src.SampleLevel(samp, tq, 0.0);
                w_1 = 1.0;
                float _e251 = deep;
                if ((_e251 > 0.0)) {
                    float4 o_9 = stoneTex.SampleLevel(samp, tq, 0.0);
                    float _e258 = bare;
                    float _e263 = bare;
                    float rLim = ((_e263 >= 0.996) ? 0.004 : ((1.0 - _e258) + 0.02));
                    if (!((o_9.x > rLim))) {
                        float _e274 = deep;
                        local_8 = (o_9.w > (_e274 + 0.02));
                    } else {
                        local_8 = true;
                    }
                    bool _e279 = local_8;
                    w_1 = (_e279 ? 0.0 : 1.0);
                }
                float3 _e283 = b_1;
                float _e290 = w_1;
                b_1 = (_e283 + ((s_4.xyz / (max(1.0, s_4.w)).xxx) * _e290));
                float _e293 = wsum;
                float _e294 = w_1;
                wsum = (_e293 + _e294);
            }
        }
        float _e299 = wsum;
        if ((_e299 > 0.0)) {
            float _e302 = blur;
            float _e307 = bare;
            float _e308 = deep;
            float m_1 = (smoothstep(0.3, 1.5, (_e302 * k_4)) * ((_e308 > 0.0) ? _e307 : 1.0));
            float3 _e314 = c_1;
            float3 _e315 = b_1;
            float _e316 = wsum;
            c_1 = lerp(_e314, (_e315 / (_e316).xxx), m_1);
            float _e320 = blur;
            float _e326 = post.res.y;
            spread_1 = ((((m_1 * _e320) * k_4) * _e326) / 1000.0);
        }
    }
    float3 _e330 = c_1;
    float _e331 = spread_1;
    return float4(_e330, _e331);
}

float3 murkColor(float3 l_3)
{
    return ((((float3(0.005, 0.0043, 0.0016) * l_3.x) * 0.55) + ((float3(0.0045, 0.004, 0.0015) * l_3.y) * 0.9)) + ((float3(0.0026, 0.0029, 0.0025) * l_3.z) * 0.6));
}

float3 sensor(float3 c_2, float2 pos_1, float k_5)
{
    float _e5 = post.time;
    float t_6 = (frac(_e5) * 91.7);
    const float _e11 = hash12_((pos_1 + (t_6).xx));
    const float _e20 = hash12_(((pos_1.yx + ((t_6 * 1.37)).xx) + (11.3).xx));
    const float _e28 = hash12_(((pos_1 + ((t_6 * 0.71)).xx) + (27.1).xx));
    float3 n_5 = (float3(_e11, _e20, _e28) - (0.5).xxx);
    float lum = dot(c_2, float3(0.299, 0.587, 0.114));
    return (c_2 + ((((n_5.y).xxx + ((n_5 - (n_5.y).xxx) * 0.35)) * (0.016 + (0.03 * sqrt(max(lum, 0.0))))) * k_5));
}

float peakWhite()
{
    float _e3 = post.display.x;
    return max(_e3, 1.0);
}

float toneLum(float l_4, float peak)
{
    bool local_9 = (bool)0;

    float tl = ((l_4 * (1.0 + (l_4 / 6.0))) / (1.0 + l_4));
    if (!((peak <= 1.0))) {
        local_9 = (l_4 <= 1.0449945);
    } else {
        local_9 = true;
    }
    bool _e18 = local_9;
    if (_e18) {
        return tl;
    }
    float t_7 = ((((l_4 - 1.0449945) / 1.4044954) * 0.5) / 0.5);
    float e_1 = (0.6 + (((peak - 0.6) * t_7) / (1.0 + t_7)));
    return lerp(tl, e_1, smoothstep(1.0449945, 2.4494898, l_4));
}

float3 tonemap(float3 hdrIn)
{
    float3 c_3 = (float3)0;

    const float _e1 = peakWhite();
    float l_19 = dot(hdrIn, float3(0.2126, 0.7152, 0.0722));
    const float _e7 = toneLum(l_19, _e1);
    c_3 = (hdrIn * (_e7 / max(l_19, 1e-5)));
    float _e14 = c_3.x;
    float _e16 = c_3.y;
    float _e18 = c_3.z;
    float m_2 = (max(_e14, max(_e16, _e18)) / _e1);
    if ((m_2 > 1.0)) {
        float3 _e24 = c_3;
        c_3 = (_e1 * lerp((_e24 / ((m_2 * _e1)).xxx), (1.0).xxx, clamp(((m_2 - 1.0) * 0.35), 0.0, 1.0)));
    }
    float3 _e39 = c_3;
    return _e39;
}

float hdrLift(float l_5, float peak_1)
{
    if ((peak_1 <= 1.0)) {
        return 1.0;
    }
    const float _e5 = toneLum(l_5, peak_1);
    const float _e7 = toneLum(l_5, 1.0);
    return max(1.0, (_e5 / min(_e7, 1.0)));
}

float3 srgbDecode(float3 v_2)
{
    float3 x_8 = max(v_2, (0.0).xxx);
    return ((x_8 <= (0.04045).xxx) ? (x_8 / (12.92).xxx) : pow(((x_8 + (0.055).xxx) / (1.055).xxx), (2.4).xxx));
}

float3 srgbEncode(float3 l_6)
{
    float3 x_9 = max(l_6, (0.0).xxx);
    return ((x_9 <= (0.0031308).xxx) ? (x_9 * 12.92) : ((1.055 * pow(x_9, (0.41666666).xxx)) - (0.055).xxx));
}

float3 srgbToP3_(float3 l_7)
{
    return mul(l_7, float3x3(float3(0.8224621, 0.0331941, 0.0170827), float3(0.177538, 0.9668058, 0.0723974), float3(0.0, 0.0, 0.9105199)));
}

float3 wideGamut(float3 l_8)
{
    bool local_10 = (bool)0;

    const float3 _e1 = srgbToP3_(l_8);
    float hi_2 = max(l_8.x, max(l_8.y, l_8.z));
    float _e10 = post.display.y;
    if (!((_e10 <= 0.0))) {
        local_10 = (hi_2 <= 1e-6);
    } else {
        local_10 = true;
    }
    bool _e19 = local_10;
    if (_e19) {
        return _e1;
    }
    float s_5 = (1.0 - (max(min(l_8.x, min(l_8.y, l_8.z)), 0.0) / hi_2));
    float _e36 = post.display.y;
    return lerp(_e1, max(l_8, (0.0).xxx), (_e36 * smoothstep(0.15, 0.85, s_5)));
}

float3 displayOut(float3 v_3)
{
    bool local_11 = (bool)0;

    float _e4 = post.display.x;
    if ((_e4 <= 1.0)) {
        float _e12 = post.display.z;
        local_11 = (_e12 < 0.5);
    } else {
        local_11 = false;
    }
    bool _e16 = local_11;
    if (_e16) {
        return v_3;
    }
    const float3 _e17 = srgbDecode(v_3);
    float3 lin = ((v_3 > (1.0).xxx) ? pow(max(v_3, (1.0).xxx), (2.2).xxx) : _e17);
    float _e31 = post.display.z;
    if ((_e31 < 0.5)) {
        const float3 _e34 = srgbEncode(lin);
        return ((v_3 > (1.0).xxx) ? _e34 : v_3);
    }
    const float3 _e39 = wideGamut(lin);
    const float3 _e40 = srgbEncode(_e39);
    return _e40;
}

float lookL(float3 c_4)
{
    return dot(c_4, float3(0.2126, 0.7152, 0.0722));
}

float3 lookScene(float3 hdrIn_1, float2 uv_3, float3 bl, float ppu, float2 res, float sun, float spread_2)
{
    float3 hdr_1 = (float3)0;
    bool local_12 = (bool)0;

    float4 L0_ = post.look[0];
    float4 L1_ = post.look[1];
    hdr_1 = hdrIn_1;
    float rp = clamp((ppu * 0.012), 0.75, 1.5);
    const float _e24 = sqr(rp);
    const float _e26 = sqr(rp);
    const float _e29 = sqr((2.0 * spread_2));
    float near_1 = ((smoothstep(25.0, 70.0, ppu) * _e24) / (_e26 + _e29));
    if (((((L0_.x + L0_.y) + L0_.z) + L0_.w) > 0.0)) {
        local_12 = (near_1 > 0.0);
    } else {
        local_12 = false;
    }
    bool _e46 = local_12;
    if (_e46) {
        float2 r_1 = ((rp).xx / res);
        const float3 _e49 = scene(uv_3);
        const float3 _e54 = scene((uv_3 + float2(r_1.x, 0.0)));
        const float3 _e59 = scene((uv_3 - float2(r_1.x, 0.0)));
        const float3 _e64 = scene((uv_3 + float2(0.0, r_1.y)));
        const float3 _e69 = scene((uv_3 - float2(0.0, r_1.y)));
        float3 blur_1 = ((((_e54 + _e59) + _e64) + _e69) * 0.25);
        float3 hp = (_e49 - blur_1);
        const float _e76 = lookL(_e54);
        const float _e77 = lookL(_e59);
        const float _e78 = lookL(_e64);
        const float _e79 = lookL(_e69);
        float2 grad = (float2((_e76 - _e77), (_e78 - _e79)) * 0.5);
        const float _e85 = lookL(_e49);
        float norm = (max(_e85, max(max(_e76, _e77), max(_e78, _e79))) + 0.03);
        float sh_1 = clamp((dot(grad, float2(0.633, 0.774)) / norm), -1.0, 1.0);
        float rel_1 = (L0_.y * near_1);
        float3 _e102 = hdr_1;
        hdr_1 = ((_e102 * max(0.0, (1.0 + ((2.4 * rel_1) * sh_1)))) + (((rel_1 * 0.5) * max(sh_1, 0.0)) * blur_1));
        const float _e118 = lookL(hp);
        float edgy = (1.0 - smoothstep(0.3, 0.8, (max(_e118, 0.0) / ((abs(_e118) + (2.0 * length(grad))) + 0.0001))));
        float rim_1 = ((L0_.z * near_1) * edgy);
        float3 edge_1 = max(hp, (0.0).xxx);
        float3 _e140 = hdr_1;
        const float _e148 = lookL(edge_1);
        hdr_1 = ((_e140 * (1.0 - (0.4 * rim_1))) + ((rim_1 * 1.4) * lerp(edge_1, ((_e148).xxx * float3(0.9, 1.0, 1.15)), 0.35)));
        float fl = (_e118 * edgy);
        float3 _e160 = hdr_1;
        hdr_1 = (_e160 + (((L0_.w * near_1) * ((max(-(fl), 0.0) * float3(0.55, 0.12, 1.0)) + (max(fl, 0.0) * float3(0.3, 0.55, 0.0)))) * 1.5));
        float gl = length(grad);
        float2 cs = (all((grad == (0.0).xx)) ? float2(1.0, 0.0) : (grad / (max(gl, 1e-30)).xx));
        float3 sector = ((0.5).xxx + (0.5 * float3(cs.x, ((cs.x * -0.49965778) + (cs.y * 0.86622286)), ((cs.x * -0.49965778) - (cs.y * 0.86622286)))));
        float3 _e215 = hdr_1;
        float3 _e216 = hdr_1;
        const float _e217 = lookL(_e216);
        hdr_1 = lerp(_e215, (((_e217).xxx * sector) * 2.24), ((L0_.x * smoothstep(0.05, 0.6, (length(grad) / norm))) * near_1));
    }
    float3 _e231 = hdr_1;
    hdr_1 = (_e231 + (bl * (((L1_.x * lerp(float3(0.06, 0.016, 0.004), float3(0.06, 0.034, 0.009), sun)) * (1.0 + (0.6 * sun))) + ((L1_.y * lerp(float3(0.02, 0.021, 0.024), float3(0.024, 0.021, 0.016), sun)) * (1.0 + (0.375 * sun))))));
    float3 _e267 = hdr_1;
    return max(_e267, (0.0).xxx);
}

float3 agx(float3 hdr_2)
{
    float3x3 m_3 = float3x3(float3(0.84247905, 0.042328242, 0.042375654), float3(0.0784336, 0.87846863, 0.0784336), float3(0.079223745, 0.07916613, 0.879143));
    float3x3 mi = float3x3(float3(1.196879, -0.052896854, -0.052971635), float3(-0.09802088, 1.1519032, -0.09804345), float3(-0.09902974, -0.098961174, 1.1510737));
    float3 x_10 = ((clamp(log2(max(mul(hdr_2, m_3), (1e-10).xxx)), (-12.47393).xxx, (4.026069).xxx) - (-12.47393).xxx) / (16.5).xxx);
    float3 x2_ = (x_10 * x_10);
    float3 x4_ = (x2_ * x2_);
    float3 v_5 = ((((((((15.5 * x4_) * x2_) - ((40.14 * x4_) * x_10)) + (31.96 * x4_)) - ((6.868 * x2_) * x_10)) + (0.4298 * x2_)) + (0.1191 * x_10)) - (0.00232).xxx);
    return pow(max(mul(v_5, mi), (0.0).xxx), (2.2).xxx);
}

float3 lookTone(float3 hdr_3)
{
    float f_7 = post.look[1].z;
    if ((f_7 <= 0.0)) {
        const float3 _e8 = tonemap(hdr_3);
        return _e8;
    }
    const float3 _e9 = tonemap(hdr_3);
    const float3 _e10 = agx(hdr_3);
    const float _e11 = lookL(hdr_3);
    const float _e12 = peakWhite();
    const float _e13 = hdrLift(_e11, _e12);
    return lerp(_e9, (_e10 * _e13), f_7);
}

float3 lookGrade(float3 cIn, float2 pos_2)
{
    float3 c_5 = (float3)0;

    float4 L2_ = post.look[2];
    float hdrScale = max(1.0, max(cIn.x, max(cIn.y, cIn.z)));
    c_5 = clamp((cIn / (hdrScale).xxx), (0.0).xxx, (1.0).xxx);
    float3 _e21 = c_5;
    float3 _e22 = c_5;
    float3 _e23 = c_5;
    float3 _e25 = c_5;
    c_5 = lerp(_e21, ((_e22 * _e23) * ((3.0).xxx - (2.0 * _e25))), L2_.z);
    float3 _e34 = c_5;
    float3 _e38 = c_5;
    const float _e39 = lookL(_e38);
    c_5 = (_e34 * (1.0 - ((L2_.w * 0.6) * (1.0 - smoothstep(0.0, 0.4, _e39)))));
    float3 _e49 = c_5;
    const float _e50 = lookL(_e49);
    float3 _e53 = c_5;
    c_5 = max((0.0).xxx, ((_e50).xxx + ((_e53 - (_e50).xxx) * (1.0 + L2_.x))));
    float _e64 = c_5.x;
    float _e66 = c_5.y;
    float _e68 = c_5.z;
    float _e72 = c_5.x;
    float _e74 = c_5.y;
    float _e76 = c_5.z;
    float chroma = (max(_e64, max(_e66, _e68)) - min(_e72, min(_e74, _e76)));
    float3 _e80 = c_5;
    c_5 = clamp((_e80 * (1.0 - ((L2_.y * 0.55) * chroma))), (0.0).xxx, (1.0).xxx);
    float grain = post.look[1].w;
    if ((grain > 0.0)) {
        float3 _e100 = c_5;
        const float _e101 = lookL(_e100);
        float _e104 = post.time;
        float t_8 = floor((_e104 * 24.0));
        const float _e112 = hash12_(float2(t_8, 1.3));
        const float _e115 = hash12_(float2(2.7, t_8));
        float2 g_2 = ((pos_2 * 0.6) + (float2(_e112, _e115) * 512.0));
        const float _e120 = vnoise(g_2);
        const float _e126 = vnoise(((g_2 * 2.3) + (17.0).xx));
        float n_6 = ((_e120 + (0.5 * _e126)) - 0.75);
        float3 _e132 = c_5;
        c_5 = (_e132 + ((((n_6 * grain) * 0.09) * (0.2 + ((3.0 * _e101) * (1.0 - _e101))))).xxx);
    }
    float3 _e146 = c_5;
    return (_e146 * hdrScale);
}

float3 lookDisplay(float3 cIn_1, float2 pos_3)
{
    bool local_13 = (bool)0;

    float _e4 = post.tideVis;
    if (!((_e4 > 0.5))) {
        float _e12 = post.heatVis;
        local_13 = (_e12 > 1.5);
    } else {
        local_13 = true;
    }
    bool _e16 = local_13;
    float maps = (_e16 ? 0.3 : 1.0);
    const float3 _e20 = lookGrade(cIn_1, pos_3);
    return lerp(cIn_1, _e20, maps);
}

float3 pondSpecks(float3 c_6, float3 hdr_4, float2 pos_4, float cells, float lit_1)
{
    if (true) {
        return c_6;
    }
    float _e11 = post.res.x;
    float _e15 = post.world.x;
    float _e20 = post.res.y;
    float _e24 = post.world.y;
    float start_1 = max(80.0, (2.0 * max((_e11 / _e15), (_e20 / _e24))));
    float _e33 = post.ppu;
    if ((_e33 <= start_1)) {
        return c_6;
    }
    float _e39 = post.ppu;
    float reveal = smoothstep(start_1, (start_1 * 2.0), _e39);
    int2 last = asint(asuint(int2(NagaDimensions2D(microTex))) - asuint((int(1)).xx));
    int2 ip = min(naga_f2i32(pos_4), last);
    float4 grains = microTex.Load(int3(ip, int(0)));
    float4 _e59 = microTex.Load(int3(min(asint(asuint(ip) + asuint(int2(int(1), int(0)))), last), int(0)));
    float ax_1 = _e59.w;
    float4 _e68 = microTex.Load(int3(min(asint(asuint(ip) + asuint(int2(int(0), int(1)))), last), int(0)));
    float ay = _e68.w;
    float behind_2 = ((reveal * (1.0 - cells)) / (1.0 + (24.0 * max(hdr_4.x, max(hdr_4.y, hdr_4.z)))));
    float emboss = -(dot(float2((ax_1 - grains.w), (ay - grains.w)), TO_LIGHT));
    return max((0.0).xxx, ((c_6 * (1.0 - (grains.w * behind_2))) + (((grains.xyz * lit_1) + (float3(0.006, 0.0065, 0.007) * emboss)) * behind_2)));
}

uint cellIndex(int x_3, int y_1)
{
    float2 _e4 = post.world;
    int2 g_3 = naga_f2i32(_e4);
    int2 c_18 = int2(x_3, y_1);
    int2 w_4 = ((c_18 < (int(0)).xx) ? asint(asuint(c_18) + asuint(g_3)) : ((c_18 >= g_3) ? asint(asuint(c_18) - asuint(g_3)) : c_18));
    return ((uint(w_4.y) * uint(g_3.x)) + uint(w_4.x));
}

float waterCell(int x_4, int y_2)
{
    const uint _e3 = cellIndex(x_4, y_2);
    float _e5 = asfloat(heatField.Load(_e3*4));
    return _e5;
}

float3 waterAt(float2 p_7)
{
    float2 u_2 = (p_7 - (0.5).xx);
    int2 i_7 = naga_f2i32(floor(u_2));
    float2 t_9 = (u_2 - floor(u_2));
    const float _e10 = waterCell(i_7.x, i_7.y);
    const float _e15 = waterCell(asint(asuint(i_7.x) + asuint(int(1))), i_7.y);
    const float _e20 = waterCell(i_7.x, asint(asuint(i_7.y) + asuint(int(1))));
    const float _e27 = waterCell(asint(asuint(i_7.x) + asuint(int(1))), asint(asuint(i_7.y) + asuint(int(1))));
    return float3(lerp(lerp(_e10, _e15, t_9.x), lerp(_e20, _e27, t_9.x), t_9.y), lerp((_e15 - _e10), (_e27 - _e20), t_9.y), lerp((_e20 - _e10), (_e27 - _e15), t_9.x));
}

float gridPost(uint base, int x_5, int y_3)
{
    const uint _e4 = cellIndex(x_5, y_3);
    float _e7 = asfloat(heatField.Load((base + _e4)*4));
    return _e7;
}

float3 fieldPost(uint base_1, float2 p_8)
{
    float h = 0.0;
    float gx = 0.0;
    float gy = 0.0;
    int j = int(0);

    float2 u_3 = (p_8 - (0.5).xx);
    int2 i_8 = naga_f2i32(floor(u_3));
    float2 t_10 = (u_3 - floor(u_3));
    float tx = t_10.x;
    float ty = t_10.y;
    float sx = (1.0 - tx);
    float sy = (1.0 - ty);
    float4 wx = (float4(((sx * sx) * sx), (((((3.0 * tx) - 6.0) * tx) * tx) + 4.0), ((((((-3.0 * tx) + 3.0) * tx) + 3.0) * tx) + 1.0), ((tx * tx) * tx)) / (6.0).xxxx);
    float4 dx = (float4((-(sx) * sx), (((3.0 * tx) - 4.0) * tx), ((((-3.0 * tx) + 2.0) * tx) + 1.0), (tx * tx)) * 0.5);
    float4 wy = (float4(((sy * sy) * sy), (((((3.0 * ty) - 6.0) * ty) * ty) + 4.0), ((((((-3.0 * ty) + 3.0) * ty) + 3.0) * ty) + 1.0), ((ty * ty) * ty)) / (6.0).xxxx);
    float4 dy = (float4((-(sy) * sy), (((3.0 * ty) - 4.0) * ty), ((((-3.0 * ty) + 2.0) * ty) + 1.0), (ty * ty)) * 0.5);
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_4) {
            int _e167 = j;
            j = asint(asuint(_e167) + asuint(int(1)));
        }
        loop_init_4 = false;
        int _e111 = j;
        if ((_e111 < int(4))) {
        } else {
            break;
        }
        {
            int _e118 = j;
            const float _e122 = gridPost(base_1, asint(asuint(i_8.x) - asuint(int(1))), asint(asuint(asint(asuint(i_8.y) + asuint(_e118))) - asuint(int(1))));
            int _e125 = j;
            const float _e129 = gridPost(base_1, i_8.x, asint(asuint(asint(asuint(i_8.y) + asuint(_e125))) - asuint(int(1))));
            int _e134 = j;
            const float _e138 = gridPost(base_1, asint(asuint(i_8.x) + asuint(int(1))), asint(asuint(asint(asuint(i_8.y) + asuint(_e134))) - asuint(int(1))));
            int _e143 = j;
            const float _e147 = gridPost(base_1, asint(asuint(i_8.x) + asuint(int(2))), asint(asuint(asint(asuint(i_8.y) + asuint(_e143))) - asuint(int(1))));
            float4 row = float4(_e122, _e129, _e138, _e147);
            float rv = dot(row, wx);
            float _e150 = h;
            int _e151 = j;
            h = (_e150 + (wy[min(uint(_e151), 3u)] * rv));
            float _e155 = gx;
            int _e156 = j;
            gx = (_e155 + (wy[min(uint(_e156), 3u)] * dot(row, dx)));
            float _e161 = gy;
            int _e162 = j;
            gy = (_e161 + (dy[min(uint(_e162), 3u)] * rv));
        }
    }
    float _e169 = h;
    float _e170 = gx;
    float _e171 = gy;
    return float3(_e169, _e170, _e171);
}

float2 swayK(float2 k_6)
{
    float2 _e3 = post.world;
    float2 q_2 = ((6.2831855).xx / _e3);
    return (round((k_6 / q_2)) * q_2);
}

float edgeSway(float2 p_9, float2 n_1, float2 flow)
{
    float t_11 = post.simTime;
    float push = clamp((dot(flow, n_1) * 0.5), -0.9, 0.9);
    float4 ph_2 = post.edgePh;
    const float2 _e18 = swayK(float2(0.747, 0.504));
    const float2 _e29 = swayK(float2(-0.252, 0.54600006));
    const float2 _e41 = swayK(float2(0.60899997, -2.0159998));
    float wob = ((sin((dot(p_9, _e18) + ((t_11 * 0.7) + ph_2.x))) * sin((dot(p_9, _e29) - ((t_11 * 0.45) + ph_2.y)))) + (0.5 * sin((dot(p_9, _e41) + ((t_11 * 1.3) + ph_2.z)))));
    return (push + (0.12 * wob));
}

float2 dropFlow(float2 p_10)
{
    float2 v_4 = (0.0).xx;
    uint k_7 = 0u;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    float2 d_2 = (float2)0;

    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e91 = k_7;
            k_7 = (_e91 + 1u);
        }
        loop_init_5 = false;
        uint _e6 = k_7;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_7;
            float4 dr = post.drops[_e11];
            float _e16 = post.simTime;
            float age_1 = (_e16 - dr.z);
            if ((dr.w > 0.0)) {
                local_14 = (age_1 > 0.0);
            } else {
                local_14 = false;
            }
            bool _e27 = local_14;
            if (_e27) {
                local_15 = (age_1 < 5.0);
            } else {
                local_15 = false;
            }
            bool _e33 = local_15;
            if (_e33) {
                d_2 = (p_10 - dr.xy);
                float2 _e37 = d_2;
                float2 _e40 = post.world;
                float2 _e41 = d_2;
                float2 _e44 = post.world;
                d_2 = (_e37 - (_e40 * round((_e41 / _e44))));
                float2 _e49 = d_2;
                float r_2 = length(_e49);
                float x_11 = ((r_2 - (age_1 * 7.0)) / 2.5);
                float _e59 = post.world.x;
                float _e63 = post.world.y;
                float fade = (1.0 - smoothstep(0.3, 0.45, (r_2 / min(_e59, _e63))));
                float2 _e71 = v_4;
                float2 _e72 = d_2;
                v_4 = (_e71 + ((_e72 / (max(r_2, 0.001)).xx) * (((dr.w * exp((-(x_11) * x_11))) * (1.0 - (age_1 / 5.0))) * fade)));
            }
        }
    }
    float2 _e93 = v_4;
    return _e93;
}

float3 pondPost(float2 p_11)
{
    float3 e = (float3)0;

    const float3 _e2 = fieldPost(524288u, p_11);
    float _e6 = post.pond.x;
    e = float3((_e6 - _e2.x), _e2.yz);
    float gl_1 = length(_e2.yz);
    if ((gl_1 > 1e-5)) {
        float _e17 = e.x;
        float _e23 = post.simTime;
        const float2 _e24 = postFlowAt(p_11, _e23);
        float _e28 = post.weather.x;
        const float2 _e30 = dropFlow(p_11);
        const float _e32 = edgeSway(p_11, (_e2.yz / (gl_1).xx), ((_e24 * _e28) + _e30));
        e.x = (_e17 + (_e32 * gl_1));
    }
    float3 _e35 = e;
    return _e35;
}

float2 vjit(float2 g)
{
    const float _e1 = hash12_(g);
    const float _e5 = hash12_((g + (17.3).xx));
    return ((float2(_e1, _e5) * 0.8) + (0.1).xx);
}

float4 vborder(float2 x_6)
{
    float2 mg = (0.0).xx;
    float2 mr = (0.0).xx;
    float md = 8.0;
    int j_1 = int(-1);
    int i_1 = (int)0;
    int j_2 = int(-2);
    int i_2 = (int)0;

    float2 n_7 = floor(x_6);
    float2 f_8 = (x_6 - n_7);
    uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
    bool loop_init_6 = true;
    while(true) {
        if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
        loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
        if (!loop_init_6) {
            int _e37 = j_1;
            j_1 = asint(asuint(_e37) + asuint(int(1)));
        }
        loop_init_6 = false;
        int _e13 = j_1;
        if ((_e13 <= int(1))) {
        } else {
            break;
        }
        {
            i_1 = int(-1);
            uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
            bool loop_init_7 = true;
            while(true) {
                if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
                loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
                if (!loop_init_7) {
                    int _e34 = i_1;
                    i_1 = asint(asuint(_e34) + asuint(int(1)));
                }
                loop_init_7 = false;
                int _e18 = i_1;
                if ((_e18 <= int(1))) {
                } else {
                    break;
                }
                {
                    int _e21 = i_1;
                    int _e23 = j_1;
                    float2 g_4 = float2(float(_e21), float(_e23));
                    const float2 _e27 = vjit((n_7 + g_4));
                    float2 r_3 = ((g_4 + _e27) - f_8);
                    float d_11 = dot(r_3, r_3);
                    float _e31 = md;
                    if ((d_11 < _e31)) {
                        md = d_11;
                        mr = r_3;
                        mg = g_4;
                    }
                }
            }
        }
    }
    md = 8.0;
    uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
    bool loop_init_8 = true;
    while(true) {
        if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
        loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
        if (!loop_init_8) {
            int _e82 = j_2;
            j_2 = asint(asuint(_e82) + asuint(int(1)));
        }
        loop_init_8 = false;
        int _e42 = j_2;
        if ((_e42 <= int(2))) {
        } else {
            break;
        }
        {
            i_2 = int(-2);
            uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
            bool loop_init_9 = true;
            while(true) {
                if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
                loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
                if (!loop_init_9) {
                    int _e79 = i_2;
                    i_2 = asint(asuint(_e79) + asuint(int(1)));
                }
                loop_init_9 = false;
                int _e47 = i_2;
                if ((_e47 <= int(2))) {
                } else {
                    break;
                }
                {
                    float2 _e50 = mg;
                    int _e51 = i_2;
                    int _e53 = j_2;
                    float2 g_5 = (_e50 + float2(float(_e51), float(_e53)));
                    const float2 _e58 = vjit((n_7 + g_5));
                    float2 r_4 = ((g_5 + _e58) - f_8);
                    float2 _e61 = mr;
                    float2 _e63 = mr;
                    if ((dot((_e61 - r_4), (_e63 - r_4)) > 1e-5)) {
                        float _e68 = md;
                        float2 _e69 = mr;
                        float2 _e73 = mr;
                        md = min(_e68, dot((0.5 * (_e69 + r_4)), normalize((r_4 - _e73))));
                    }
                }
            }
        }
    }
    float _e84 = md;
    float2 _e85 = mg;
    const float _e90 = hash12_(((n_7 + _e85) + (0.37).xx));
    float2 _e91 = mr;
    return float4(_e84, _e90, _e91);
}

float2 tileN(float S)
{
    float2 _e3 = post.world;
    return max(round((_e3 / (S).xx)), (1.0).xx);
}

float2 wrapL(float2 c_7, float2 n_2)
{
    return (c_7 - (n_2 * floor((c_7 / n_2))));
}

float2 wrapStep(float2 k_8, float2 n_3)
{
    return ((k_8 < (0.0).xx) ? (k_8 + n_3) : ((k_8 >= n_3) ? (k_8 - n_3) : k_8));
}

float vnoiseT(float2 wp_2, float f_2, float2 o)
{
    const float2 _e5 = tileN((1.0 / f_2));
    float2 _e8 = post.world;
    float2 p_13 = ((wp_2 * (_e5 / _e8)) + o);
    float2 c_19 = floor(p_13);
    float2 t_12 = (p_13 - c_19);
    float2 w_5 = ((t_12 * t_12) * ((3.0).xx - (2.0 * t_12)));
    const float2 _e21 = wrapL(c_19, _e5);
    float2 c1_ = (((_e21 + (1.0).xx) >= _e5) ? (0.0).xx : (_e21 + (1.0).xx));
    const float _e32 = hash12_(_e21);
    const float _e36 = hash12_(float2(c1_.x, _e21.y));
    const float _e42 = hash12_(float2(_e21.x, c1_.y));
    const float _e43 = hash12_(c1_);
    return lerp(lerp(_e32, _e36, w_5.x), lerp(_e42, _e43, w_5.x), w_5.y);
}

float fbm3T(float2 wp_3, float f_3, float2 o_1)
{
    const float _e3 = vnoiseT(wp_3, f_3, o_1);
    const float _e13 = vnoiseT(wp_3, (f_3 * 2.03), ((o_1 * 2.03) + (1.7).xx));
    const float _e24 = vnoiseT(wp_3, (f_3 * 4.07), ((o_1 * 4.07) + (3.1).xx));
    return (((_e3 * 0.5) + (_e13 * 0.3)) + (_e24 * 0.2));
}

float4 vborderT(float2 q_1, float S_1, float2 o_2)
{
    float2 mg_1 = (0.0).xx;
    float2 mr_1 = (0.0).xx;
    float md_1 = 8.0;
    int j_3 = int(-1);
    int i_3 = (int)0;
    int j_4 = int(-2);
    int i_4 = (int)0;

    const float2 _e3 = tileN(S_1);
    float2 N = max(_e3, (3.0).xx);
    float2 _e9 = post.world;
    float2 Sv = (_e9 / N);
    float2 x_12 = ((q_1 / Sv) + o_2);
    float2 n_8 = floor(x_12);
    float2 f_9 = (x_12 - n_8);
    const float2 _e15 = wrapL(n_8, N);
    uint2 loop_bound_10 = uint2(4294967295u, 4294967295u);
    bool loop_init_10 = true;
    while(true) {
        if (all(loop_bound_10 == uint2(0u, 0u))) { break; }
        loop_bound_10 -= uint2(loop_bound_10.y == 0u, 1u);
        if (!loop_init_10) {
            int _e51 = j_3;
            j_3 = asint(asuint(_e51) + asuint(int(1)));
        }
        loop_init_10 = false;
        int _e26 = j_3;
        if ((_e26 <= int(1))) {
        } else {
            break;
        }
        {
            i_3 = int(-1);
            uint2 loop_bound_11 = uint2(4294967295u, 4294967295u);
            bool loop_init_11 = true;
            while(true) {
                if (all(loop_bound_11 == uint2(0u, 0u))) { break; }
                loop_bound_11 -= uint2(loop_bound_11.y == 0u, 1u);
                if (!loop_init_11) {
                    int _e48 = i_3;
                    i_3 = asint(asuint(_e48) + asuint(int(1)));
                }
                loop_init_11 = false;
                int _e31 = i_3;
                if ((_e31 <= int(1))) {
                } else {
                    break;
                }
                {
                    int _e34 = i_3;
                    int _e36 = j_3;
                    float2 g_6 = float2(float(_e34), float(_e36));
                    const float2 _e40 = wrapStep((_e15 + g_6), N);
                    const float2 _e41 = vjit(_e40);
                    float2 r_5 = ((g_6 + _e41) - f_9);
                    float d_12 = dot(r_5, r_5);
                    float _e45 = md_1;
                    if ((d_12 < _e45)) {
                        md_1 = d_12;
                        mr_1 = r_5;
                        mg_1 = g_6;
                    }
                }
            }
        }
    }
    md_1 = 8.0;
    uint2 loop_bound_12 = uint2(4294967295u, 4294967295u);
    bool loop_init_12 = true;
    while(true) {
        if (all(loop_bound_12 == uint2(0u, 0u))) { break; }
        loop_bound_12 -= uint2(loop_bound_12.y == 0u, 1u);
        if (!loop_init_12) {
            int _e97 = j_4;
            j_4 = asint(asuint(_e97) + asuint(int(1)));
        }
        loop_init_12 = false;
        int _e56 = j_4;
        if ((_e56 <= int(2))) {
        } else {
            break;
        }
        {
            i_4 = int(-2);
            uint2 loop_bound_13 = uint2(4294967295u, 4294967295u);
            bool loop_init_13 = true;
            while(true) {
                if (all(loop_bound_13 == uint2(0u, 0u))) { break; }
                loop_bound_13 -= uint2(loop_bound_13.y == 0u, 1u);
                if (!loop_init_13) {
                    int _e94 = i_4;
                    i_4 = asint(asuint(_e94) + asuint(int(1)));
                }
                loop_init_13 = false;
                int _e61 = i_4;
                if ((_e61 <= int(2))) {
                } else {
                    break;
                }
                {
                    float2 _e64 = mg_1;
                    int _e65 = i_4;
                    int _e67 = j_4;
                    float2 g_7 = (_e64 + float2(float(_e65), float(_e67)));
                    const float2 _e72 = wrapStep((_e15 + g_7), N);
                    const float2 _e73 = vjit(_e72);
                    float2 r_6 = ((g_7 + _e73) - f_9);
                    float2 _e76 = mr_1;
                    float2 _e78 = mr_1;
                    if ((dot((_e76 - r_6), (_e78 - r_6)) > 1e-5)) {
                        float _e83 = md_1;
                        float2 _e84 = mr_1;
                        float2 _e88 = mr_1;
                        md_1 = min(_e83, dot((0.5 * (_e84 + r_6)), normalize((r_6 - _e88))));
                    }
                }
            }
        }
    }
    float _e99 = md_1;
    float2 _e106 = mg_1;
    const float2 _e108 = wrapStep((_e15 + _e106), N);
    const float _e112 = hash12_((_e108 + (0.37).xx));
    float2 _e113 = mr_1;
    return float4(((_e99 * 0.5) * (Sv.x + Sv.y)), _e112, (_e113 * Sv));
}

float4 specks(float2 wp_4, float s0_, float rmax, float ppu_1, float seed, float share)
{
    const float2 _e8 = tileN((1.0 / s0_));
    float _e13 = post.world.x;
    float _e19 = post.world.y;
    float s_6 = (0.5 * ((_e8.x / _e13) + (_e8.y / _e19)));
    float2 _e26 = post.world;
    float2 p_14 = ((wp_4 * (_e8 / _e26)) + (seed).xx);
    float2 cu = floor(p_14);
    const float2 _e32 = wrapL(cu, _e8);
    const float _e36 = hash12_((_e32 + (3.3).xx));
    const float _e40 = hash12_((_e32 + (12.9).xx));
    if ((_e40 > share)) {
        return (0.0).xxxx;
    }
    const float _e47 = hash12_((_e32 + (9.1).xx));
    const float _e51 = hash12_((_e32 + (5.7).xx));
    float2 o_10 = ((float2(_e47, _e51) * 0.6) + (0.2).xx);
    const float _e61 = hash12_((_e32 + (1.9).xx));
    float r_7 = (rmax * (0.3 + (0.7 * _e61)));
    float aa = (s_6 / max(ppu_1, 0.001));
    float2 dv = ((p_14 - cu) - o_10);
    const float _e74 = atan2z(dv.y, dv.x);
    float d_13 = (length(dv) * (((1.0 + (0.1 * sin(((2.0 * _e74) + (_e36 * 40.0))))) + (0.08 * sin(((3.0 * _e74) + (_e36 * 17.0))))) + (0.05 * sin(((5.0 * _e74) + (_e36 * 7.0))))));
    float cov = (1.0 - smoothstep((r_7 - aa), (r_7 + aa), d_13));
    const float _e117 = sqr(((d_13 - (r_7 * 0.85)) / max((r_7 * 0.14), aa)));
    float rim_2 = exp(-(_e117));
    float3 col = ((_e36 > 0.88) ? float3(0.5, 0.42, 0.33) : ((_e36 > 0.6) ? float3(1.0, 0.72, 0.42) : float3(1.0, 0.94, 0.84)));
    const float _e141 = hash12_((_e32 + (7.7).xx));
    return float4(((col * (0.35 + (1.4 * pow(_e141, 2.5)))) * lerp(1.0, (0.55 + (0.9 * rim_2)), (step(0.12, r_7) * step(_e36, 0.6)))), cov);
}

float frustules(float2 wp_5, float ppu_2)
{
    float px_2 = (1.0 / max(ppu_2, 0.001));
    const float2 _e7 = tileN(11.0);
    float2 _e10 = post.world;
    float2 sp_1 = (_e10 / _e7);
    float2 cu_1 = floor((wp_5 / sp_1));
    const float2 _e14 = wrapL(cu_1, _e7);
    const float _e18 = hash12_((_e14 + (21.0).xx));
    if ((_e18 > 0.25)) {
        return 0.0;
    }
    const float2 _e25 = vjit((_e14 + (23.0).xx));
    float2 ctr = ((cu_1 + _e25) * sp_1);
    const float _e31 = hash12_((_e14 + (25.0).xx));
    float L_1 = (0.8 + (1.4 * _e31));
    const float _e39 = hash12_((_e14 + (27.0).xx));
    float W = (L_1 * (0.13 + (0.09 * _e39)));
    const float _e49 = hash12_((_e14 + (29.0).xx));
    const float2 _e52 = rot2_((wp_5 - ctr), (_e49 * 3.1416));
    float u_4 = (_e52.x / L_1);
    float w_6 = (_e52.y / W);
    float half_ = (sqrt(max((1.0 - (u_4 * u_4)), 0.0)) * (0.8 + (0.2 * (1.0 - (u_4 * u_4)))));
    float e_2 = ((abs(w_6) - half_) * W);
    const float _e79 = sqr((e_2 / max(0.03, (0.9 * px_2))));
    float outline = (exp(-(_e79)) * step(abs(u_4), 1.0));
    float inside = (step(abs(w_6), half_) * step(abs(u_4), 1.0));
    const float _e98 = sqr((_e52.y / max(0.02, (0.8 * px_2))));
    float raphe = ((exp(-(_e98)) * step(abs(u_4), 0.85)) * step(0.07, abs(u_4)));
    float striae = ((pow((0.5 + (0.5 * cos(((_e52.x * 6.2832) / 0.12)))), 4.0) * smoothstep(0.08, 0.02, ((0.12 * px_2) * 6.0))) * inside);
    return ((((outline + (0.5 * raphe)) + (0.2 * striae)) + (0.03 * inside)) * smoothstep(3.0, 10.0, ppu_2));
}

bool iceShownAny()
{
    float _e2 = asfloat(heatField.Load(10485776));
    return (asuint(_e2) != 0u);
}

float bubSd(Bub b_2, float2 d_3)
{
    const float _e4 = atan2z(d_3.y, d_3.x);
    return (length(d_3) - (b_2.r * ((1.0 + (b_2.e.x * cos((2.0 * (_e4 - b_2.e.y))))) + (b_2.e.z * cos((3.0 * (_e4 - b_2.e.w)))))));
}

float4 bubLook(Bub b_3, float2 d_4, float sd, float px, float gain)
{
    float r_8 = b_3.r;
    float l_20 = length(d_4);
    float lit_2 = dot((d_4 / (max(l_20, 1e-6)).xx), LAMP_L);
    float w0_ = max((0.035 * r_8), (0.7 * px));
    float w_7 = (w0_ + ((b_3.focus * 0.2) * r_8));
    float k_15 = (w0_ / w_7);
    float wo = (w_7 * (1.0 + (0.9 * max(lit_2, 0.0))));
    float ca_1 = ((0.008 + (0.025 * b_3.focus)) * r_8);
    float3 sdc = float3((sd - ca_1), sd, (sd + ca_1));
    float3 outer = (((exp((-((sdc / (wo).xxx)) * (sdc / (wo).xxx))) * (w_7 / wo)) * k_15) * (0.35 + (0.65 * smoothstep(-0.7, 0.9, lit_2))));
    float band_2 = (r_8 * (0.2 + (0.08 * b_3.e.x)));
    const float _e69 = sqr(((sd + band_2) / (1.3 * w_7)));
    float inner = ((exp(-(_e69)) * k_15) * (0.12 + (0.4 * max(-(lit_2), 0.0))));
    float inside_1 = (1.0 - smoothstep(-(w_7), w_7, sd));
    float tir = (inside_1 * smoothstep((-(band_2) - w_7), (-(band_2) + w_7), sd));
    float2 s_7 = (d_4 - ((LAMP_L * r_8) * 0.36));
    float sw = (((0.09 * r_8) + px) + ((0.2 * r_8) * b_3.focus));
    const float _e106 = sqr(sw);
    const float _e113 = sqr((((0.09 * r_8) + px) / sw));
    float spot = ((exp((-(dot(s_7, s_7)) / _e106)) * _e113) * inside_1);
    float ring = (0.5 + (0.5 * cos(((-(sd) / ((0.075 * r_8) * (1.0 + b_3.focus))) * 6.2831855))));
    float fringe = ((((ring * exp((min(sd, 0.0) / (0.3 * r_8)))) * inside_1) * smoothstep(0.15, 0.6, b_3.focus)) * 0.25);
    const float _e148 = atan2z(d_4.y, d_4.x);
    float a_2 = ((_e148 / 6.2831855) + (b_3.h * 3.7));
    float slot = floor((a_2 * 13.0));
    const float _e162 = hash12_(float2(slot, (b_3.h * 97.0)));
    const float _e169 = hash12_(float2(slot, (b_3.h * 31.0)));
    float fa = ((((slot + 0.25) + (0.5 * _e169)) / 13.0) - (b_3.h * 3.7));
    float fs = (((0.03 + (0.05 * _e162)) * r_8) + px);
    float2 fq = (d_4 - (float2(cos((fa * 6.2831855)), sin((fa * 6.2831855))) * ((l_20 - sd) - (0.02 * r_8))));
    const float _e200 = sqr(fs);
    float fleck = (((exp((-(dot(fq, fq)) / _e200)) * step(0.72, _e162)) * (1.0 - b_3.focus)) * smoothstep(10.0, 30.0, (r_8 / px)));
    float3 light_1 = (((((float3(0.17, 0.18, 0.19) * outer) + (float3(0.1, 0.105, 0.11) * inner)) + (float3(0.08, 0.08, 0.072) * spot)) + (float3(0.05, 0.052, 0.056) * fringe)) + (float3(0.07, 0.06, 0.045) * fleck));
    return float4((light_1 * gain), max((((1.0 - (0.3 * inside_1)) - ((0.6 * tir) * lerp(1.0, 0.5, b_3.focus))) - (0.4 * fleck)), 0.1));
}

float bubWall(float sd_1, float sdn)
{
    return max(sd_1, (0.5 * (sd_1 - sdn)));
}

BubGen ConstructBubGen(float2 arg0, float arg1, float arg2, float arg3) {
    BubGen ret = (BubGen)0;
    ret.back = arg0;
    ret.tau = arg1;
    ret.key = arg2;
    ret.win = arg3;
    return ret;
}

BubGen bubGen(float2 wp_6, uint g_1, bool vapor)
{
    float life = (vapor ? 4.0 : 5.0);
    float _e8 = post.simTime;
    float clock_1 = ((_e8 / life) + (0.5 * float(g_1)));
    float age_2 = frac(clock_1);
    float tau_1 = (age_2 * life);
    float _e18 = post.simTime;
    const float2 _e19 = postFlowAt(wp_6, _e18);
    float _e26 = post.simTime;
    const float2 _e30 = postFlowAt((wp_6 - (_e19 * (tau_1 * 0.5))), (_e26 - (tau_1 * 0.5)));
    float2 back_1 = (_e30 * tau_1);
    const BubGen bubgen = ConstructBubGen(back_1, tau_1, ((frac((floor(clock_1) * 0.618034)) * 89.0) + (23.0 * float(g_1))), (smoothstep(0.0, 0.15, age_2) * (1.0 - smoothstep(0.85, 1.0, age_2))));
    return bubgen;
}

float boilAt(float T)
{
    return smoothstep(91.0, 99.0, T);
}

Bub ConstructBub(float2 arg0, float arg1, float arg2, float4 arg3, float arg4) {
    Bub ret = (Bub)0;
    ret.c = arg0;
    ret.r = arg1;
    ret.focus = arg2;
    ret.e = arg3;
    ret.h = arg4;
    return ret;
}

BubSet bubSet(float2 cell, float sp, bool vapor_1, BubGen gen)
{
    BubSet o_3 = (BubSet)0;
    float phase_1 = 0.0;
    uint k_9 = 0u;
    float nr = (float)0;
    float dist = (float)0;

    float seed_3 = ((vapor_1 ? 41.0 : 0.0) + gen.key);
    const float _e12 = hash12_((cell + (seed_3).xx));
    if ((_e12 >= (vapor_1 ? 0.35 : 0.3))) {
        BubSet _e17 = o_3;
        const BubSet bubset = _e17;
        return bubset;
    }
    const float _e26 = hash12_(((cell + (seed_3).xx) + (7.7).xx));
    const float _e32 = hash12_(((cell + (seed_3).xx) + (9.9).xx));
    float2 born = (((cell + (0.25).xx) + (0.5 * float2(_e26, _e32))) * sp);
    float _e40 = post.simTime;
    float t0_ = (_e40 - gen.tau);
    const float2 _e43 = postFlowAt(born, t0_);
    const float2 _e53 = postFlowAt((born + (_e43 * (gen.tau * 0.5))), (t0_ + (gen.tau * 0.5)));
    float2 ctr_1 = (born + (_e53 * gen.tau));
    float2 _e59 = post.world;
    float2 _e62 = post.world;
    const float3 _e67 = waterAt((ctr_1 - (_e59 * floor((ctr_1 / _e62)))));
    float T_2 = _e67.x;
    float _e75 = post.heat.x;
    float gas = (smoothstep(42.0, 85.0, T_2) * smoothstep(5.0, 15.0, (T_2 - _e75)));
    const float _e83 = boilAt(T_2);
    if ((_e12 >= (vapor_1 ? (0.35 * _e83) : (0.3 * gas)))) {
        BubSet _e88 = o_3;
        const BubSet bubset_1 = _e88;
        return bubset_1;
    }
    const float _e94 = hash12_(((cell + (seed_3).xx) + (3.1).xx));
    const float _e100 = hash12_(((cell + (seed_3).xx) + (4.2).xx));
    const float _e107 = hash12_(((cell + (seed_3).xx) + (5.3).xx));
    float g_8 = (((_e94 + _e100) + _e107) - 1.5);
    float rm = ((min(((vapor_1 ? 0.22 : (0.06 + (0.12 * gas))) * exp((0.85 * g_8))), (vapor_1 ? 0.36 : 0.3)) * sp) * gen.win);
    const float _e133 = hash12_(((cell + (seed_3).xx) + (11.1).xx));
    const float _e139 = hash12_(((cell + (seed_3).xx) + (12.2).xx));
    const float _e145 = hash12_(((cell + (seed_3).xx) + (13.3).xx));
    const float _e151 = hash12_(((cell + (seed_3).xx) + (14.4).xx));
    float4 hs = float4(_e133, _e139, _e145, _e151);
    o_3.a = ConstructBub(ctr_1, rm, 0.0, float4((0.02 + ((0.09 * hs.x) * hs.x)), (hs.y * 3.1416), (0.025 * hs.z), (hs.w * 2.0944)), (_e12 * 53.0));
    o_3.n = 1u;
    if (vapor_1) {
        float t_13 = post.simTime;
        phase_1 = frac((((t_13 * 0.5) * (0.6 + (0.8 * hs.z))) + (_e12 * 13.0)));
        float _e196 = phase_1;
        float _e202 = phase_1;
        o_3.a.r = ((rm * sqrt(smoothstep(0.0, 0.8, _e196))) * (1.0 - smoothstep(0.86, 0.94, _e202)));
        float _e209 = phase_1;
        float wob_1 = (1.0 + (3.0 * smoothstep(0.7, 0.92, _e209)));
        o_3.a.e = float4(((0.04 * wob_1) * sin(((t_13 * 9.0) + (hs.x * 20.0)))), ((hs.y * 3.1416) + (t_13 * 0.7)), ((0.03 * wob_1) * sin(((t_13 * 13.0) + (hs.w * 20.0)))), ((hs.w * 2.0944) - (t_13 * 0.5)));
        o_3.a.focus = (0.15 + (0.35 * hs.x));
        float _e259 = phase_1;
        float cp = clamp(((_e259 - 0.88) / 0.12), 0.0, 1.0);
        const float _e275 = sqr((1.0 - cp));
        float _e278 = phase_1;
        o_3.flash = float2((rm * (0.3 + (1.6 * cp))), ((_e278 > 0.88) ? (_e275 * gen.win) : 0.0));
    } else {
        const float _e299 = hash12_(((cell + (seed_3).xx) + (15.5).xx));
        o_3.a.focus = ((_e299 < 0.22) ? (0.55 + (0.45 * hs.z)) : (0.12 * hs.x));
    }
    const float _e308 = hash12_(((cell + (seed_3).xx) + (16.6).xx));
    float _e309 = phase_1;
    float _e313 = phase_1;
    float left = (vapor_1 ? max(smoothstep(0.88, 0.92, _e309), (1.0 - smoothstep(0.05, 0.3, _e313))) : 0.0);
    uint nb = (vapor_1 ? ((left > 0.0) ? 2u : 0u) : ((_e308 < 0.4) ? ((_e308 < 0.12) ? 2u : 1u) : 0u));
    float _e340 = o_3.a.r;
    float _e343 = o_3.a.focus;
    o_3.reach = ((_e340 * (1.25 + (0.8 * _e343))) + (0.05 * sp));
    uint2 loop_bound_14 = uint2(4294967295u, 4294967295u);
    bool loop_init_14 = true;
    while(true) {
        if (all(loop_bound_14 == uint2(0u, 0u))) { break; }
        loop_bound_14 -= uint2(loop_bound_14.y == 0u, 1u);
        if (!loop_init_14) {
            uint _e477 = k_9;
            k_9 = (_e477 + 1u);
        }
        loop_init_14 = false;
        uint _e354 = k_9;
        if ((_e354 < nb)) {
        } else {
            break;
        }
        {
            uint _e361 = k_9;
            const float _e365 = hash12_((((cell + (seed_3).xx) + (17.7).xx) + (float(_e361)).xx));
            uint _e371 = k_9;
            const float _e375 = hash12_((((cell + (seed_3).xx) + (18.8).xx) + (float(_e371)).xx));
            uint _e381 = k_9;
            const float _e385 = hash12_((((cell + (seed_3).xx) + (19.9).xx) + (float(_e381)).xx));
            float3 hk = float3(_e365, _e375, _e385);
            float an = (hk.x * 6.2831855);
            nr = (rm * (0.3 + (0.4 * hk.y)));
            float _e397 = nr;
            dist = (rm + (_e397 * 0.55));
            if (vapor_1) {
                nr = ((rm * (0.05 + (0.05 * hk.y))) * left);
                dist = (rm * (0.35 + (0.6 * hk.z)));
            }
            float _e418 = dist;
            float _e421 = nr;
            float _e424 = o_3.a.focus;
            float _e442 = o_3.a.h;
            uint _e443 = k_9;
            Bub nbub = ConstructBub((ctr_1 + (float2(cos(an), sin(an)) * _e418)), _e421, (_e424 + (vapor_1 ? 0.1 : 0.0)), float4((0.03 * hk.z), (hk.z * 6.0), 0.015, (hk.y * 6.0)), (_e442 + (7.0 * float((_e443 + 1u)))));
            uint _e451 = k_9;
            if ((_e451 == 0u)) {
                o_3.b = nbub;
            } else {
                o_3.c = nbub;
            }
            float _e458 = o_3.reach;
            float _e459 = dist;
            float _e460 = nr;
            o_3.reach = max(_e458, ((_e459 + (_e460 * (1.25 + (0.8 * nbub.focus)))) + (0.05 * sp)));
            uint _e474 = o_3.n;
            o_3.n = (_e474 + 1u);
        }
    }
    if (vapor_1) {
        float _e481 = o_3.reach;
        float _e484 = o_3.flash.x;
        o_3.reach = max(_e481, (_e484 + (0.1 * sp)));
    }
    BubSet _e489 = o_3;
    const BubSet bubset_2 = _e489;
    return bubset_2;
}

Bub bubOf(BubSet s_1, uint k_10)
{
    if ((k_10 == 1u)) {
        const Bub bub_2 = s_1.b;
        return bub_2;
    }
    if ((k_10 == 2u)) {
        const Bub bub_3 = s_1.c;
        return bub_3;
    }
    const Bub bub_4 = s_1.a;
    return bub_4;
}

bool2 bubblesNear(float3 water)
{
    float up = (length(water.yz) * 2.5);
    float _e14 = post.heat.x;
    return bool2((((water.x + (up * 0.7)) + 3.0) > max(42.0, (_e14 + 5.0))), (((water.x + (up * 1.8)) + 3.0) > 91.0));
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

Bubbles ConstructBubbles(float2 arg0, float arg1, float3 arg2) {
    Bubbles ret = (Bubbles)0;
    ret.bend = arg0;
    ret.w = arg1;
    ret.light = arg2;
    return ret;
}

Bubbles bubblesAt(float2 wpIn, float ppu_3, float3 water_1)
{
    Bubbles o_4 = ConstructBubbles((0.0).xx, 1.0, (0.0).xxx);
    bool local_16 = (bool)0;
    float best = 0.0;
    uint f_4 = 0u;
    int j_5 = (int)0;
    int i_5 = (int)0;
    bool local_17 = (bool)0;
    uint k_11 = (uint)0;

    const bool2 _e10 = bubblesNear(water_1);
    if (!(_e10.x)) {
        local_16 = !(_e10.y);
    } else {
        local_16 = false;
    }
    bool _e18 = local_16;
    if (_e18) {
        Bubbles _e19 = o_4;
        const Bubbles bubbles = _e19;
        return bubbles;
    }
    float2 _e22 = post.world;
    float2 _e25 = post.world;
    float2 wp_18 = (wpIn - (_e22 * floor((wpIn / _e25))));
    float px_3 = (1.0 / max(ppu_3, 0.001));
    uint2 loop_bound_15 = uint2(4294967295u, 4294967295u);
    bool loop_init_15 = true;
    while(true) {
        if (all(loop_bound_15 == uint2(0u, 0u))) { break; }
        loop_bound_15 -= uint2(loop_bound_15.y == 0u, 1u);
        if (!loop_init_15) {
            uint _e232 = f_4;
            f_4 = (_e232 + 1u);
        }
        loop_init_15 = false;
        uint _e38 = f_4;
        if ((_e38 < 4u)) {
        } else {
            break;
        }
        {
            uint _e41 = f_4;
            bool vapor_2 = (_e41 >= 2u);
            uint _e44 = f_4;
            if (!(_e10[min(uint(naga_div(_e44, 2u)), 1u)])) {
                continue;
            }
            float sp_2 = (vapor_2 ? 1.8 : 0.7);
            uint _e52 = f_4;
            const BubGen _e55 = bubGen(wp_18, naga_mod(_e52, 2u), vapor_2);
            if ((_e55.win <= 0.0)) {
                continue;
            }
            float2 c0_ = floor(((wp_18 - _e55.back) / (sp_2).xx));
            j_5 = int(-1);
            uint2 loop_bound_16 = uint2(4294967295u, 4294967295u);
            bool loop_init_16 = true;
            while(true) {
                if (all(loop_bound_16 == uint2(0u, 0u))) { break; }
                loop_bound_16 -= uint2(loop_bound_16.y == 0u, 1u);
                if (!loop_init_16) {
                    int _e229 = j_5;
                    j_5 = asint(asuint(_e229) + asuint(int(1)));
                }
                loop_init_16 = false;
                int _e66 = j_5;
                if ((_e66 <= int(1))) {
                } else {
                    break;
                }
                {
                    i_5 = int(-1);
                    uint2 loop_bound_17 = uint2(4294967295u, 4294967295u);
                    bool loop_init_17 = true;
                    while(true) {
                        if (all(loop_bound_17 == uint2(0u, 0u))) { break; }
                        loop_bound_17 -= uint2(loop_bound_17.y == 0u, 1u);
                        if (!loop_init_17) {
                            int _e226 = i_5;
                            i_5 = asint(asuint(_e226) + asuint(int(1)));
                        }
                        loop_init_17 = false;
                        int _e71 = i_5;
                        if ((_e71 <= int(1))) {
                        } else {
                            break;
                        }
                        {
                            int _e74 = i_5;
                            int _e76 = j_5;
                            const BubSet _e80 = bubSet((c0_ + float2(float(_e74), float(_e76))), sp_2, vapor_2, _e55);
                            if (!((_e80.n == 0u))) {
                                local_17 = (length((wp_18 - _e80.a.c)) > (_e80.reach + (3.0 * px_3)));
                            } else {
                                local_17 = true;
                            }
                            bool _e97 = local_17;
                            if (_e97) {
                                continue;
                            }
                            const float _e102 = bubSd(_e80.a, (wp_18 - _e80.a.c));
                            const float _e107 = bubSd(_e80.b, (wp_18 - _e80.b.c));
                            const float _e117 = bubSd(_e80.c, (wp_18 - _e80.c.c));
                            float3 sd_2 = float3(_e102, ((_e80.n > 1u) ? _e107 : 1000000.0), ((_e80.n > 2u) ? _e117 : 1000000.0));
                            k_11 = 0u;
                            uint2 loop_bound_18 = uint2(4294967295u, 4294967295u);
                            bool loop_init_18 = true;
                            while(true) {
                                if (all(loop_bound_18 == uint2(0u, 0u))) { break; }
                                loop_bound_18 -= uint2(loop_bound_18.y == 0u, 1u);
                                if (!loop_init_18) {
                                    uint _e192 = k_11;
                                    k_11 = (_e192 + 1u);
                                }
                                loop_init_18 = false;
                                uint _e126 = k_11;
                                if ((_e126 < _e80.n)) {
                                } else {
                                    break;
                                }
                                {
                                    uint _e129 = k_11;
                                    const Bub _e130 = bubOf(_e80, _e129);
                                    float2 d_14 = (wp_18 - _e130.c);
                                    uint _e133 = k_11;
                                    float deep_1 = (-(sd_2[min(uint(_e133), 2u)]) / max(_e130.r, 1e-5));
                                    float _e140 = best;
                                    if ((deep_1 > _e140)) {
                                        best = deep_1;
                                        float q_3 = clamp((1.0 - deep_1), 0.0, 1.0);
                                        o_4.bend = ((d_14 * (0.5 + (q_3 * q_3))) * (1.0 - (0.6 * _e130.focus)));
                                    }
                                    if ((_e130.r <= (1.5 * px_3))) {
                                        continue;
                                    }
                                    uint _e162 = k_11;
                                    uint _e164 = k_11;
                                    const float _e170 = bubWall(sd_2[min(uint(_e162), 2u)], sd_2[min(uint(naga_mod((_e164 + 1u), 3u)), 2u)]);
                                    uint _e171 = k_11;
                                    const float _e177 = bubWall(_e170, sd_2[min(uint(naga_mod((_e171 + 2u), 3u)), 2u)]);
                                    const float4 _e179 = bubLook(_e130, d_14, _e177, px_3, 1.0);
                                    float _e181 = o_4.w;
                                    o_4.w = (_e181 * _e179.w);
                                    float3 _e186 = o_4.light;
                                    o_4.light = ((_e186 * _e179.w) + _e179.xyz);
                                }
                            }
                            if ((_e80.flash.y > 0.0)) {
                                float fw = max((0.04 * _e80.flash.x), px_3);
                                float3 _e204 = o_4.light;
                                const float _e220 = sqr(((length((wp_18 - _e80.a.c)) - _e80.flash.x) / fw));
                                o_4.light = (_e204 + ((float3(0.07, 0.075, 0.08) * _e80.flash.y) * exp(-(_e220))));
                            }
                        }
                    }
                }
            }
        }
    }
    Bubbles _e234 = o_4;
    const Bubbles bubbles_1 = _e234;
    return bubbles_1;
}

float probeCold(float T_1)
{
    float _e7 = post.heat.x;
    return (smoothstep(4.0, 1.0, T_1) * smoothstep(2.0, 5.0, (_e7 - T_1)));
}

float3 extremes(float3 c_8, float3 water_2, float behind, Bubbles bub_1)
{
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;
    float3 o_5 = (float3)0;

    float T_3 = water_2.x;
    const bool2 _e5 = bubblesNear(water_2);
    if ((T_3 > 4.0)) {
        local_18 = !(_e5.x);
    } else {
        local_18 = false;
    }
    bool _e13 = local_18;
    if (_e13) {
        local_19 = !(_e5.y);
    } else {
        local_19 = false;
    }
    bool _e19 = local_19;
    if (_e19) {
        return c_8;
    }
    float k_16 = (0.35 + (0.65 * behind));
    o_5 = c_8;
    float3 _e25 = o_5;
    const float _e30 = probeCold(T_3);
    o_5 = (_e25 + ((float3(0.012, 0.016, 0.02) * _e30) * k_16));
    float3 _e34 = o_5;
    o_5 = ((_e34 * bub_1.w) + bub_1.light);
    if (_e5.y) {
        float3 _e40 = o_5;
        const float _e45 = boilAt(T_3);
        o_5 = (_e40 + ((float3(0.012, 0.007, 0.003) * _e45) * k_16));
    }
    float3 _e49 = o_5;
    return _e49;
}

float needleW(float s_2)
{
    return (0.45 * pow(clamp((s_2 / 3.0), 0.0, 1.0), 0.6));
}

float3 dryGround(float2 wp_7, float away, float3 rel, float ppu_4, float parch)
{
    float3 c_9 = (float3)0;
    float3 plate = (float3)0;

    float px_4 = (1.0 / max(ppu_4, 0.001));
    float bake = smoothstep(0.0, 0.6, parch);
    const float _e15 = fbm3T(wp_7, 0.18, (0.0).xx);
    float dryness = (smoothstep(0.3, 7.0, (away + (4.0 * (_e15 - 0.45)))) * bake);
    const float _e28 = fbm3T(wp_7, 0.07, (3.0).xx);
    const float _e32 = vnoiseT(wp_7, 0.9, (0.0).xx);
    c_9 = ((lerp(float3(0.01, 0.0085, 0.0062), float3(0.05, 0.041, 0.03), dryness) * (0.6 + (0.7 * _e28))) * (0.85 + (0.3 * _e32)));
    float3 _e53 = c_9;
    c_9 = (_e53 * lerp((1.0).xxx, float3(0.85, 0.95, 0.9), (smoothstep(0.55, 0.8, _e28) * (1.0 - dryness))));
    const float _e74 = vnoiseT(wp_7, 0.15, (0.0).xx);
    float tl_1 = ((rel.x * 40.0) + (0.6 * (_e74 - 0.5)));
    float tf = frac(tl_1);
    float tdist = (min(tf, (1.0 - tf)) / max((40.0 * length(rel.yz)), 0.0001));
    const float _e93 = hash12_(float2(round(tl_1), 3.0));
    float tw = (0.04 + (0.12 * _e93));
    const float _e100 = sqr((tdist / max(tw, px_4)));
    const float _e110 = vnoiseT(wp_7, 0.25, ((_e93 * 9.0)).xx);
    const float _e118 = vnoiseT(wp_7, 1.5, (0.0).xx);
    float tide = ((((exp(-(_e100)) * step(0.8, _e93)) * smoothstep(0.35, 0.7, _e110)) * (0.5 + (0.5 * _e118))) * smoothstep(0.5, 2.5, away));
    float3 _e128 = c_9;
    c_9 = (_e128 + ((float3(0.05, 0.046, 0.039) * tide) * (0.5 + dryness)));
    float near_2 = smoothstep(8.0, 30.0, ppu_4);
    const float4 _e145 = specks(wp_7, 2.4, 0.26, ppu_4, 0.0, 0.8);
    const float4 _e150 = specks(wp_7, 6.0, 0.3, ppu_4, 17.0, 0.9);
    const float4 _e155 = specks(wp_7, 0.8, 0.22, ppu_4, 41.0, 0.25);
    float3 gr = ((((_e145.xyz * _e145.w) * 0.06) + (((_e150.xyz * _e150.w) * 0.04) * near_2)) + ((_e155.xyz * _e155.w) * 0.09));
    float3 _e174 = c_9;
    c_9 = (_e174 + (gr * lerp(0.3, 1.0, dryness)));
    float3 _e180 = c_9;
    const float _e185 = frustules(wp_7, ppu_4);
    c_9 = (_e180 + ((float3(0.07, 0.074, 0.07) * _e185) * lerp(0.4, 1.0, dryness)));
    float damp = (1.0 - bake);
    if ((damp > 0.0)) {
        float3 _e196 = c_9;
        c_9 = (_e196 + ((gr * damp) * 0.45));
        const float _e206 = vnoiseT(wp_7, 1.3, (5.0).xx);
        float pm = ((0.36 - _e28) - (0.04 * (_e206 - 0.5)));
        float pw = (0.08 * max(0.03, (0.9 * px_4)));
        float puddle = ((smoothstep(-(pw), pw, pm) * smoothstep(0.6, 2.0, away)) * damp);
        float3 _e225 = c_9;
        c_9 = (_e225 * (1.0 - (0.55 * puddle)));
        float3 _e231 = c_9;
        const float _e240 = vnoiseT(wp_7, 2.1, (1.0).xx);
        c_9 = (_e231 + ((float3(0.006, 0.0065, 0.007) * puddle) * pow(_e240, 6.0)));
        float3 _e245 = c_9;
        const float _e251 = sqr((pm / pw));
        const float _e263 = vnoiseT(wp_7, 1.7, (3.0).xx);
        c_9 = (_e245 + ((((float3(0.07, 0.075, 0.08) * exp(-(_e251))) * smoothstep(0.6, 2.0, away)) * damp) * (0.4 + (0.6 * _e263))));
        float3 _e270 = c_9;
        const float _e279 = vnoiseT(wp_7, 0.45, (9.0).xx);
        c_9 = (_e270 + ((float3(0.004, 0.0045, 0.005) * damp) * smoothstep(0.55, 0.9, _e279)));
    }
    float2 z = (0.0).xx;
    const float _e288 = fbm3T(wp_7, 0.09, z);
    const float _e292 = fbm3T(wp_7, 0.09, (5.2).xx);
    const float _e300 = vnoiseT(wp_7, 1.1, z);
    const float _e304 = vnoiseT(wp_7, 1.1, (2.7).xx);
    const float _e313 = vnoiseT(wp_7, 3.7, z);
    const float _e317 = vnoiseT(wp_7, 3.7, (6.1).xx);
    float2 warp = ((((float2(_e288, _e292) - (0.5).xx) * 2.4) + ((float2(_e300, _e304) - (0.5).xx) * 0.35)) + ((float2(_e313, _e317) - (0.5).xx) * 0.1));
    float2 q_4 = (wp_7 + warp);
    const float4 _e327 = vborderT(q_4, 7.5, z);
    float e1_ = _e327.x;
    const float4 _e332 = vborderT(q_4, 2.8, (11.321428).xx);
    float e2_ = _e332.x;
    float open = (smoothstep(1.5, 5.0, (away + (3.0 * (_e15 - 0.45)))) * smoothstep(0.35, 1.0, parch));
    const float _e347 = vnoiseT(q_4, 0.3, z);
    float w1_ = (open * (0.1 + (0.08 * _e347)));
    const float _e356 = hash12_(float2(_e327.y, 4.0));
    float sub = (smoothstep(0.4, 0.7, (_e356 + (0.35 * dryness))) * smoothstep(4.0, 9.0, away));
    const float _e370 = vnoiseT(q_4, 0.6, (4.0).xx);
    float w2_ = (sub * (0.035 + (0.035 * _e370)));
    float de = min((e1_ - w1_), ((sub > 0.01) ? (e2_ - w2_) : 1000.0));
    float gap = (1.0 - smoothstep((-(px_4) * 0.7), (px_4 * 0.7), de));
    float curl = (exp((-(max(de, 0.0)) / 0.45)) * open);
    const float _e405 = sqr((max(de, 0.0) / max(0.035, (0.9 * px_4))));
    float lip = ((exp(-(_e405)) * smoothstep(0.01, 0.05, max(w1_, w2_))) * open);
    float3 _e414 = c_9;
    const float _e426 = vnoiseT(wp_7, 3.0, z);
    plate = ((_e414 * (1.0 + (0.8 * curl))) + ((float3(0.11, 0.096, 0.075) * lip) * (0.5 + (0.7 * _e426))));
    float3 _e434 = plate;
    plate = (_e434 * (1.0 - ((0.15 * smoothstep(0.6, 2.5, de)) * open)));
    float3 _e444 = c_9;
    float3 floorc = ((_e444 * 0.2) + ((_e150.xyz * _e150.w) * 0.015));
    float3 _e453 = plate;
    return lerp(_e453, floorc, (gap * open));
}

float4 mudDrops(float2 wp_8, float t_3, float S0_, float rmin, float rmax_1, float tau, float seed_1, int spat)
{
    float4 o_6 = (0.0).xxxx;
    int j_6 = int(-1);
    int i_6 = (int)0;
    int k_12 = (int)0;
    int m = (int)0;

    const float2 _e11 = tileN(S0_);
    float2 _e14 = post.world;
    float2 S_3 = (_e14 / _e11);
    float2 cell_1 = floor((wp_8 / S_3));
    const float2 _e18 = wrapL(cell_1, _e11);
    uint2 loop_bound_19 = uint2(4294967295u, 4294967295u);
    bool loop_init_19 = true;
    while(true) {
        if (all(loop_bound_19 == uint2(0u, 0u))) { break; }
        loop_bound_19 -= uint2(loop_bound_19.y == 0u, 1u);
        if (!loop_init_19) {
            int _e436 = j_6;
            j_6 = asint(asuint(_e436) + asuint(int(1)));
        }
        loop_init_19 = false;
        int _e21 = j_6;
        if ((_e21 <= int(1))) {
        } else {
            break;
        }
        {
            i_6 = int(-1);
            uint2 loop_bound_20 = uint2(4294967295u, 4294967295u);
            bool loop_init_20 = true;
            while(true) {
                if (all(loop_bound_20 == uint2(0u, 0u))) { break; }
                loop_bound_20 -= uint2(loop_bound_20.y == 0u, 1u);
                if (!loop_init_20) {
                    int _e433 = i_6;
                    i_6 = asint(asuint(_e433) + asuint(int(1)));
                }
                loop_init_20 = false;
                int _e26 = i_6;
                if ((_e26 <= int(1))) {
                } else {
                    break;
                }
                {
                    int _e29 = i_6;
                    int _e31 = j_6;
                    float2 id = (cell_1 + float2(float(_e29), float(_e31)));
                    int _e35 = i_6;
                    int _e37 = j_6;
                    const float2 _e41 = wrapStep((_e18 + float2(float(_e35), float(_e37))), _e11);
                    k_12 = int(0);
                    uint2 loop_bound_21 = uint2(4294967295u, 4294967295u);
                    bool loop_init_21 = true;
                    while(true) {
                        if (all(loop_bound_21 == uint2(0u, 0u))) { break; }
                        loop_bound_21 -= uint2(loop_bound_21.y == 0u, 1u);
                        if (!loop_init_21) {
                            int _e430 = k_12;
                            k_12 = asint(asuint(_e430) + asuint(int(1)));
                        }
                        loop_init_21 = false;
                        int _e44 = k_12;
                        if ((_e44 < int(3))) {
                        } else {
                            break;
                        }
                        {
                            int _e47 = k_12;
                            int _e52 = k_12;
                            float2 h_1 = (_e41 + float2((seed_1 + (float(_e47) * 7.31)), (float(_e52) * 3.17)));
                            const float _e58 = hash12_(h_1);
                            int _e63 = k_12;
                            float age_3 = (t_3 + ((tau * log(max(_e58, 0.0001))) * (1.0 + float(_e63))));
                            if ((age_3 <= 0.0)) {
                                continue;
                            }
                            const float _e74 = hash12_((h_1 + (1.7).xx));
                            const float _e75 = sqr(_e74);
                            float r0_ = lerp(rmin, rmax_1, _e75);
                            const float _e80 = hash12_((h_1 + (2.9).xx));
                            const float _e84 = hash12_((h_1 + (4.3).xx));
                            float2 d_15 = (wp_8 - ((id + float2(_e80, _e84)) * S_3));
                            float dl = length(d_15);
                            float2 dir_1 = (d_15 / (max(dl, 0.0001)).xx);
                            float R = (r0_ * (1.0 + (0.5 * (1.0 - exp((-(age_3) / 7.0))))));
                            const float _e112 = vnoise((((d_15 / (r0_).xx) * 1.8) + (h_1 * 13.0)));
                            const float _e124 = vnoise((((d_15 / (r0_).xx) * 6.0) + h_1));
                            float rag = ((1.0 + (0.22 * (_e112 - 0.5))) + (0.08 * (_e124 - 0.5)));
                            float rr = ((dl / R) * rag);
                            float _e134 = o_6.x;
                            o_6.x = max(_e134, ((1.0 - smoothstep(0.85, 1.0, rr)) * smoothstep(0.0, 1.2, age_3)));
                            float _e147 = o_6.y;
                            o_6.y = max(_e147, ((smoothstep(0.55, 0.95, rr) * (1.0 - smoothstep(0.95, 1.02, rr))) * smoothstep(0.5, 2.0, age_3)));
                            const float _e166 = hash12_((h_1 + (6.1).xx));
                            float life_1 = exp((-(age_3) / lerp(0.35, 1.1, _e166)));
                            if ((life_1 > 0.01)) {
                                const float _e183 = vnoise(((dir_1 * 1.4) + (h_1 * 2.3)));
                                const float _e195 = vnoise(((dir_1 * 6.0) + (h_1 * 4.1)));
                                const float _e206 = vnoise((((d_15 / (r0_).xx) * 9.0) + h_1));
                                float rb = (((dl / (r0_ * 0.9)) * rag) * (((1.0 + (0.18 * (_e183 - 0.5))) + (0.07 * (_e195 - 0.5))) + (0.04 * (_e206 - 0.5))));
                                float inside_2 = (1.0 - smoothstep(0.9, 1.0, rb));
                                const float _e229 = hash12_((h_1 + (9.1).xx));
                                const float _e233 = hash12_((h_1 + (9.7).xx));
                                float2 q_5 = (((d_15 / ((r0_ * 0.9)).xx) - float2(-0.24858, -0.37511998)) + (0.12 * (float2(_e229, _e233) - (0.5).xx)));
                                const float _e246 = hash12_((h_1 + (8.2).xx));
                                float glint = exp((-(dot(q_5, q_5)) / lerp(0.0012, 0.004, _e246)));
                                const float _e257 = vnoise(((dir_1 * 5.0) + (h_1 * 7.0)));
                                const float _e266 = vnoise((((d_15 / (r0_).xx) * 12.0) + h_1));
                                float seg = (smoothstep(0.35, 0.8, _e257) * (0.5 + (0.7 * _e266)));
                                const float _e276 = sqr(((rb - 0.86) / 0.05));
                                float arc = ((exp(-(_e276)) * pow(max(dot(dir_1, float2(0.5524, 0.8336)), 0.0), 1.5)) * seg);
                                float _e291 = o_6.z;
                                o_6.z = max(_e291, ((((1.3 * glint) + (0.45 * arc)) * inside_2) * life_1));
                                float _e302 = o_6.w;
                                o_6.w = max(_e302, ((inside_2 * (0.25 + (0.75 * smoothstep(0.5, 0.93, rb)))) * min((life_1 * 2.0), 1.0)));
                            }
                            m = int(0);
                            uint2 loop_bound_22 = uint2(4294967295u, 4294967295u);
                            bool loop_init_22 = true;
                            while(true) {
                                if (all(loop_bound_22 == uint2(0u, 0u))) { break; }
                                loop_bound_22 -= uint2(loop_bound_22.y == 0u, 1u);
                                if (!loop_init_22) {
                                    int _e427 = m;
                                    m = asint(asuint(_e427) + asuint(int(1)));
                                }
                                loop_init_22 = false;
                                int _e319 = m;
                                if ((_e319 < spat)) {
                                } else {
                                    break;
                                }
                                {
                                    int _e321 = m;
                                    float2 hm = (h_1 + float2((float(_e321) * 1.93), 11.0));
                                    const float _e328 = hash12_(hm);
                                    if ((_e328 < 0.35)) {
                                        continue;
                                    }
                                    const float _e334 = hash12_((hm + (0.7).xx));
                                    float an_1 = (_e334 * 6.2832);
                                    const float _e344 = hash12_((hm + (1.1).xx));
                                    float2 ds = (d_15 - ((float2(cos(an_1), sin(an_1)) * r0_) * (1.3 + (1.4 * _e344))));
                                    const float _e354 = hash12_((hm + (2.3).xx));
                                    float rs = ((r0_ * lerp(0.08, 0.2, _e354)) * (1.0 + (0.4 * (1.0 - exp((-(age_3) / 5.0))))));
                                    const float _e377 = vnoise((((ds / (rs).xx) * 1.5) + hm));
                                    float us = ((length(ds) / rs) * (1.0 + (0.3 * (_e377 - 0.5))));
                                    float _e387 = o_6.x;
                                    o_6.x = max(_e387, ((1.0 - smoothstep(0.7, 1.0, us)) * smoothstep(0.1, 0.8, age_3)));
                                    float _e400 = o_6.z;
                                    o_6.z = max(_e400, ((exp((-(dot(((ds / (rs).xx) - float2(-0.22096, -0.33344)), ((ds / (rs).xx) - float2(-0.22096, -0.33344)))) / 0.06)) * exp((-(age_3) / 0.3))) * 0.7));
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    float4 _e438 = o_6;
    return _e438;
}

float3 heatRamp(float u)
{
    float3 a_3 = lerp(float3(0.02, 0.04, 0.18), float3(0.0, 0.42, 0.48), smoothstep(0.0, 0.35, u));
    float3 b_4 = lerp(a_3, float3(1.0, 0.52, 0.12), smoothstep(0.35, 0.7, u));
    return lerp(b_4, float3(1.0, 0.95, 0.82), smoothstep(0.75, 1.0, u));
}

float2 duckRoot(float2 p_12, float2 o_7, float2 dir, float len, float wr, float seed_2, float ppu_5)
{
    float2 d_5 = (float2)0;
    bool local_20 = (bool)0;

    d_5 = (p_12 - o_7);
    float2 _e9 = d_5;
    float2 _e12 = post.world;
    float2 _e13 = d_5;
    float2 _e16 = post.world;
    d_5 = (_e9 - (_e12 * round((_e13 / _e16))));
    float2 _e21 = d_5;
    float along = (dot(_e21, dir) / len);
    float capR = (((6.0 * wr) + (2.0 / ppu_5)) / (0.45 * len));
    if (!((along < -(capR)))) {
        local_20 = (along > (1.0 + capR));
    } else {
        local_20 = true;
    }
    bool _e41 = local_20;
    if (_e41) {
        return (0.0).xx;
    }
    float s_8 = clamp(along, 0.0, 1.0);
    float2 perp = float2(-(dir.y), dir.x);
    float _e53 = post.simTime;
    float _e66 = post.simTime;
    const float _e71 = vnoise(float2(((s_8 * 2.5) - (_e66 * 0.08)), seed_2));
    float bend_1 = (len * ((((0.07 * sin(((_e53 * 0.37) + seed_2))) * s_8) * s_8) + ((0.05 * (_e71 - 0.5)) * s_8)));
    float2 _e79 = d_5;
    float off = (dot(_e79, perp) - bend_1);
    float focus_1 = smoothstep(0.05, 0.8, s_8);
    float blur_2 = (lerp(0.6, 0.04, focus_1) + (0.7 / ppu_5));
    float w_8 = ((wr * (1.0 + (0.2 * smoothstep(0.86, 0.95, along)))) * (1.0 - (0.15 * smoothstep(0.97, 1.1, along))));
    float endD = (((max((along - 1.0), 0.0) + max(-(along), 0.0)) * len) * 0.45);
    float r_9 = (length(float2(off, endD)) / w_8);
    const float _e127 = sqr(((r_9 - 0.85) / (0.12 + (blur_2 / w_8))));
    float walls = exp(-(_e127));
    float inner_1 = (1.0 - smoothstep(0.8, (1.0 + (blur_2 / w_8)), r_9));
    const float _e141 = vnoise(float2(off, seed_2));
    float bands = (0.5 + (0.5 * smoothstep(0.75, 0.95, abs(((frac((((along * len) / 1.8) + (0.3 * _e141))) * 2.0) - 1.0)))));
    const float _e164 = sqr(((r_9 - 0.95) / (0.1 + (blur_2 / w_8))));
    float sheath = ((exp(-(_e164)) * smoothstep(0.86, 0.95, along)) * 0.6);
    const float _e177 = vnoise(float2(((along * len) * 0.7), seed_2));
    float light_2 = ((((walls * (0.6 + (0.4 * _e177))) + ((inner_1 * 0.18) * bands)) + sheath) * lerp(0.06, 1.0, pow(max(focus_1, 0.0), 1.5)));
    return float2(light_2, (inner_1 * lerp(0.1, 1.0, focus_1)));
}

float keepAxis(float d_6, float lo, float hi, float band)
{
    float e_3 = (0.01 * band);
    float up_1 = (0.5 * (d_6 + sqrt(((d_6 * d_6) + (e_3 * e_3)))));
    float dn = (up_1 - d_6);
    return ((up_1 * smoothstep(0.0, max(band, (6.0 * up_1)), hi)) - (dn * smoothstep(0.0, max(band, (6.0 * dn)), lo)));
}

float2 keepInFrame(float2 d_7, float2 lo_1, float2 hi_1, float band_1)
{
    const float _e11 = keepAxis(d_7.x, max(lo_1.x, 0.0), max(hi_1.x, 0.0), band_1);
    const float _e19 = keepAxis(d_7.y, max(lo_1.y, 0.0), max(hi_1.y, 0.0), band_1);
    return float2(_e11, _e19);
}

float2 keepInView(float2 d_8, float2 pos_5)
{
    float2 _e4 = post.res;
    float _e9 = post.res.y;
    const float2 _e12 = keepInFrame(d_8, pos_5, (_e4 - pos_5), (0.1 * _e9));
    return _e12;
}

float lightPassed(float2 wp_9)
{
    float k_13 = (float)0;
    bool local_21 = (bool)0;

    float _e4 = post.pond.z;
    k_13 = _e4;
    if (true) {
        float _e14 = post.duck.w;
        local_21 = (_e14 > 0.0);
    } else {
        local_21 = false;
    }
    bool _e18 = local_21;
    if (_e18) {
        float _e19 = k_13;
        float4 _e22 = post.duck;
        float4 _e25 = post.duckB;
        float2 _e28 = post.world;
        const float _e29 = duckShade(wp_9, _e22, _e25, _e28);
        k_13 = (_e19 * (1.0 - _e29));
    }
    float _e33 = k_13;
    return _e33;
}

float lampAt(float2 wp_10)
{
    float4 _e3 = post.lamp;
    float2 _e6 = post.world;
    const float _e7 = lampOf(wp_10, _e3, _e6);
    return _e7;
}

float lightPost(float2 wp_11, float S_2)
{
    float _e4 = post.ambient;
    float _e7 = post.ambient;
    float _e13 = post.season;
    const float _e16 = lightPassed(wp_11);
    const float _e18 = lampAt(wp_11);
    const float _e19 = withLamp(((_e4 + (((1.0 - _e7) * S_2) * _e13)) * _e16), _e18);
    return _e19;
}

float3 shadeOver(float3 c_10, float2 wp_12)
{
    float2 d_9 = (float2)0;

    float4 lp = post.lamp;
    if ((lp.w >= 0.0)) {
        return c_10;
    }
    d_9 = (wp_12 - lp.xy);
    float2 _e11 = d_9;
    float2 _e14 = post.world;
    float2 _e15 = d_9;
    float2 _e18 = post.world;
    d_9 = (_e11 - (_e14 * round((_e15 / _e18))));
    float2 _e23 = d_9;
    float u_5 = (length(_e23) / max(lp.z, 0.0001));
    float s_9 = clamp((-(lp.w) / 0.9), 0.0, 1.0);
    float dark = (s_9 * (1.0 - smoothstep(0.8, 1.0, u_5)));
    const float _e46 = sqr(((u_5 - 1.03) * 16.0));
    float rim_3 = (exp(-(_e46)) * s_9);
    return ((c_10 * lerp((1.0).xxx, float3(0.2, 0.225, 0.2875), dark)) + (float3(0.006, 0.009, 0.014) * rim_3));
}

Lit litFrom(float l_9, float lamp_1, float focus)
{
    Lit o_8 = (Lit)0;

    o_8.lamp = lamp_1;
    float _e8 = post.ambient;
    const float _e9 = litR(l_9, _e8);
    o_8.r = clamp(_e9, -0.7, 1.6);
    float _e22 = o_8.r;
    float3 tint = lerp(float3(0.96, 0.98, 1.03), float3(1.03, 1.0, 0.95), clamp(_e22, 0.0, 1.0));
    float _e33 = o_8.lamp;
    o_8.k = lerp(tint, float3(1.2, 0.92, 0.6), (_e33 / max(l_9, 0.001)));
    float _e45 = o_8.r;
    o_8.play = (clamp((focus - 1.0), -1.0, 1.5) * clamp(_e45, 0.0, 1.2));
    o_8.shadow = 0.0;
    Lit _e52 = o_8;
    const Lit lit_3 = _e52;
    return lit_3;
}

float litGain(Lit l_10, float cells_1)
{
    float2 g_9 = lerp(LIT_GROUND, LIT_CELL, cells_1);
    float s_10 = (1.0 - (l_10.shadow * (1.0 - cells_1)));
    return ((g_9.x * pow((g_9.y / g_9.x), (l_10.r * s_10))) * max(0.0, (1.0 + (((1.0 * l_10.play) * s_10) * (1.0 - cells_1)))));
}

float coverAt(float2 uv_4)
{
    float4 _e4 = liveTex.SampleLevel(samp, uv_4, 0.0);
    return min(1.0, _e4.w);
}

float sunShadow(float2 uv_5, Lit l_11, float ppu_6, float2 res_1)
{
    bool local_22 = (bool)0;

    float sun_1 = clamp(l_11.r, 0.0, 1.0);
    float px_5 = (0.3 * ppu_6);
    if (!((sun_1 <= 0.02))) {
        local_22 = (px_5 < 1.0);
    } else {
        local_22 = true;
    }
    bool _e18 = local_22;
    if (_e18) {
        return 0.0;
    }
    float2 o_11 = (TO_LIGHT * px_5);
    float2 side_1 = (float2(-(o_11.y), o_11.x) * 0.5);
    const float _e30 = coverAt((uv_5 + (o_11 / res_1)));
    const float _e36 = coverAt((uv_5 + (((o_11 * 0.7) + side_1) / res_1)));
    const float _e43 = coverAt((uv_5 + (((o_11 * 0.7) - side_1) / res_1)));
    const float _e50 = coverAt((uv_5 + (((o_11 * 1.3) + side_1) / res_1)));
    const float _e57 = coverAt((uv_5 + (((o_11 * 1.3) - side_1) / res_1)));
    float occ = ((((_e30 + _e36) + _e43) + _e50) + _e57);
    return ((((0.55 * sun_1) * occ) / 5.0) * smoothstep(1.0, 3.0, px_5));
}

float cellShare(float4 all_, float4 live)
{
    const float _e8 = lookL((live.xyz / (max(1.0, live.w)).xxx));
    const float _e15 = lookL((all_.xyz / (max(1.0, all_.w)).xxx));
    return clamp((_e8 / max(_e15, 0.0001)), 0.0, 1.0);
}

float3 litShow(float3 cIn_2, Lit l_12, float cells_2)
{
    const float _e3 = lookL(cIn_2);
    float shine = (1.0 + ((((2.5 * max(l_12.play, 0.0)) * (1.0 - l_12.shadow)) * (1.0 - cells_2)) * smoothstep(0.08, 0.4, _e3)));
    const float _e36 = litGain(l_12, cells_2);
    float3 c_20 = ((max((0.0).xxx, lerp((_e3).xxx, cIn_2, (1.0 + ((0.12 * cells_2) * clamp(l_12.r, 0.0, 1.0))))) * _e36) * shine);
    float m_4 = max(c_20.x, max(c_20.y, c_20.z));
    if ((m_4 <= 0.7)) {
        return c_20;
    }
    const float _e46 = peakWhite();
    float top = (_e46 - 0.7);
    return ((c_20 * (0.7 + (top * (1.0 - exp((-((m_4 - 0.7)) / top)))))) / (m_4).xxx);
}

float3 floorLit(Lit l_13, float mud)
{
    float s_11 = (1.0 - l_13.shadow);
    float sun_2 = (0.03 + (0.13 * pow(clamp((l_13.r * s_11), 0.0, 1.6), 1.4)));
    return ((((float3(1.0, 0.9, 0.7) * sun_2) + ((float3(0.7, 0.48999998, 0.266) * l_13.lamp) * s_11)) * (0.009 + (0.135 * mud))) * max(0.0, (1.0 + (l_13.play * s_11))));
}

float sunLook(Lit l_14)
{
    return clamp(l_14.r, 0.0, 1.3);
}

float3 sunGrade(float3 c_11, Lit l_15)
{
    const float _e2 = lookL(c_11);
    float hi_3 = max(c_11.x, max(c_11.y, c_11.z));
    float pale = (1.0 - ((hi_3 - min(c_11.x, min(c_11.y, c_11.z))) / max(hi_3, 0.0001)));
    const float _e25 = sunLook(l_15);
    return (c_11 * lerp((1.0).xxx, float3(1.05, 1.0, 0.86), (((1.0 * min(_e25, 1.0)) * lerp(0.3, 1.0, pale)) * lerp(0.5, 1.0, smoothstep(0.08, 0.6, _e2)))));
}

float seaFocus(float light, Lit l_16)
{
    return (1.0 + ((light - 1.0) * lerp(0.45, 0.825, clamp(l_16.r, 0.0, 1.0))));
}

float lensAt(float2 wp_13)
{
    float2 d_10 = (float2)0;

    float _e4 = post.lens.w;
    if ((_e4 <= 0.0)) {
        return 0.0;
    }
    float4 _e10 = post.lens;
    d_10 = (wp_13 - _e10.xy);
    float2 _e14 = d_10;
    float2 _e17 = post.world;
    float2 _e18 = d_10;
    float2 _e21 = post.world;
    d_10 = (_e14 - (_e17 * round((_e18 / _e21))));
    float _e29 = post.lens.z;
    float _e35 = post.lens.z;
    float2 _e36 = d_10;
    return (1.0 - smoothstep((0.62 * _e29), _e35, length(_e36)));
}

float3 mapsOver(float3 cIn_3, float2 wp_14, float2 pos_6, float water_3)
{
    float3 c_12 = (float3)0;
    bool local_23 = (bool)0;

    if (LEAN) {
        return cIn_3;
    }
    c_12 = cIn_3;
    float _e8 = post.tideVis;
    if ((_e8 > 0.5)) {
        float2 _e13 = post.world;
        float _e16 = post.simTime;
        float4 _e19[4] = post.tide;
        float4 _e22 = post.tidePh;
        const float _e23 = tideAt(wp_14, _e13, _e16, _e19, _e22);
        const float _e24 = lightPost(wp_14, _e23);
        float3 ramp = lerp(lerp(float3(0.03, 0.04, 0.16), float3(0.0, 0.42, 0.5), smoothstep(0.0, 0.5, _e24)), float3(1.0, 0.86, 0.32), smoothstep(0.45, 1.0, _e24));
        float3 _e45 = c_12;
        c_12 = lerp(_e45, ramp, 0.42);
        float band_3 = (_e24 * 10.0);
        float w_9 = fwidth(band_3);
        float contour = (1.0 - smoothstep(0.0, (w_9 * 1.2), min(frac(band_3), (1.0 - frac(band_3)))));
        float3 _e62 = c_12;
        c_12 = (_e62 + ((0.22).xxx * contour));
    }
    float _e70 = post.heat.w;
    if ((_e70 > 0.5)) {
        float2 _e75 = post.world;
        float _e78 = post.simTime;
        float4 _e81[4] = post.tide;
        float4 _e84 = post.tidePh;
        const float _e85 = tideAt(wp_14, _e75, _e78, _e81, _e84);
        const float _e86 = lightPost(wp_14, _e85);
        float G = clamp(_e86, 0.0, 1.0);
        float _e92 = post.tideVis;
        if ((_e92 < 0.5)) {
            float3 ramp_1 = lerp(lerp(float3(0.03, 0.02, 0.1), float3(0.36, 0.2, 0.62), smoothstep(0.0, 0.45, G)), float3(0.72, 0.9, 1.0), smoothstep(0.4, 1.0, G));
            float3 _e115 = c_12;
            c_12 = lerp(_e115, ramp_1, lerp(0.25, 0.45, smoothstep(0.0, 0.4, G)));
        }
        float band_4 = (_e85 * 4.0);
        float w_10 = fwidth(band_4);
        float line_ = (1.0 - smoothstep(0.0, (w_10 * 1.2), min(frac(band_4), (1.0 - frac(band_4)))));
        float3 _e137 = c_12;
        float _e144 = post.season;
        c_12 = (_e137 + ((((float3(0.55, 0.62, 1.0) * (0.12 + (0.12 * _e144))) * line_) * step(0.02, _e85)) * step(_e85, 0.98)));
        float2 _e160 = post.world;
        float _e163 = post.simTime;
        float4 _e168[4] = post.tide;
        float4 _e171 = post.tidePh;
        const float _e172 = tideAt(wp_14, _e160, (_e163 + 20.0), _e168, _e171);
        float F = (_e172 - 0.5);
        float _e175 = fwidth(F);
        float ghost = (1.0 - smoothstep(0.0, (_e175 * 1.5), abs(F)));
        float dash = step(0.5, frac(dot(pos_6, float2(0.0707, 0.0707))));
        float3 _e190 = c_12;
        c_12 = (_e190 + ((float3(0.28800002, 0.35999998, 0.4) * ghost) * dash));
    }
    const float _e198 = lensAt(wp_14);
    float _e201 = post.heatVis;
    if (!((_e201 > 1.5))) {
        local_23 = (_e198 > 0.0);
    } else {
        local_23 = true;
    }
    bool _e210 = local_23;
    if (_e210) {
        float _e213 = post.heatVis;
        float full = float((_e213 > 1.5));
        float3 _e217 = c_12;
        float _e221 = post.heat.y;
        float _e226 = post.heat.z;
        float _e230 = post.heat.y;
        const float3 _e236 = heatRamp(clamp(((water_3 - _e221) / (_e226 - _e230)), 0.0, 1.0));
        float _e239 = post.tideVis;
        c_12 = lerp(_e217, _e236, ((0.4 * ((_e239 < 0.5) ? full : 0.0)) * (1.0 - _e198)));
        float3 _e250 = c_12;
        const float3 _e258 = heatRamp(clamp(((water_3 - -20.0) / 120.0), 0.0, 0.85));
        c_12 = lerp(_e250, _e258, (0.2 * _e198));
        float band_5 = ((water_3 * lerp(0.5, 0.2, _e198)) + (0.5 * _e198));
        float w_11 = fwidth(band_5);
        float iso = (1.0 - smoothstep(0.0, (w_11 * 1.2), min(frac(band_5), (1.0 - frac(band_5)))));
        float3 _e281 = c_12;
        c_12 = (_e281 + ((float3(1.0, 0.7, 0.4) * iso) * max((0.16 * full), (0.08 * _e198))));
    }
    float3 _e294 = c_12;
    return _e294;
}

float4 toolAt(float2 wp_15, float ppu_7)
{
    float hw = 0.36;
    float wet = 1000000.0;
    float rate = 0.05;

    float4 _e4 = post.tool;
    float2 d_16 = (wp_15 - _e4.xy);
    float4 _e9 = post.tool;
    float2 ax_2 = normalize(_e9.zw);
    float s_12 = dot(d_16, ax_2);
    float lat = dot(d_16, float2(-(ax_2.y), ax_2.x));
    float kind = post.toolB.x;
    float t_14 = max(s_12, 0.0);
    if ((kind < 1.5)) {
        const float _e32 = needleW(t_14);
        hw = (_e32 + 0.004);
        float _e38 = post.toolB.w;
        wet = _e38;
    } else {
        if ((kind < 2.5)) {
            hw = lerp(0.34, 1.1, smoothstep(0.0, 12.0, t_14));
            wet = 0.6;
            rate = 0.035;
        } else {
            if ((kind > 3.5)) {
                float _e54 = post.toolB.w;
                hw = _e54;
                wet = 0.0;
                rate = 0.025;
            }
        }
    }
    float _e58 = hw;
    float _e61 = hw;
    float sd_3 = ((s_12 < 0.0) ? (length(d_16) - _e61) : (abs(lat) - _e58));
    float _e72 = hw;
    float across = (((s_12 < 0.0) ? (float(sign(lat)) * length(d_16)) : lat) / max(_e72, 0.0001));
    float _e83 = post.toolB.y;
    float _e89 = wet;
    float _e93 = rate;
    float blur_3 = (((1.2 / max(ppu_7, 0.001)) + ((1.0 - _e83) * 0.5)) + (max((t_14 - _e89), 0.0) * _e93));
    return float4(sd_3, clamp(across, -1.0, 1.0), s_12, blur_3);
}

float2 toolBend(float2 wp_16)
{
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;

    if (true) {
        float _e9 = post.toolB.x;
        local_24 = (_e9 < 1.5);
    } else {
        local_24 = true;
    }
    bool _e13 = local_24;
    if (!(_e13)) {
        float _e20 = post.toolB.x;
        if ((_e20 > 2.5)) {
            float _e28 = post.toolB.x;
            local_26 = (_e28 < 3.5);
        } else {
            local_26 = false;
        }
        bool _e32 = local_26;
        local_25 = _e32;
    } else {
        local_25 = true;
    }
    bool _e34 = local_25;
    if (_e34) {
        return (0.0).xx;
    }
    float _e39 = post.ppu;
    const float4 _e40 = toolAt(wp_16, _e39);
    if ((_e40.x > 0.0)) {
        return (0.0).xx;
    }
    float4 _e48 = post.tool;
    float2 ax_3 = normalize(_e48.zw);
    float _e70 = post.toolB.y;
    return (float2(-(ax_3.y), ax_3.x) * (((_e40.y * sqrt(max(0.0, (1.0 - (_e40.y * _e40.y))))) * -7.0) * _e70));
}

float3 instrument(float3 cIn_4, float2 wp_17, float ppu_8)
{
    bool local_27 = (bool)0;
    float3 c_13 = (float3)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;
    float3 body = (float3)0;

    float kind_1 = post.toolB.x;
    if (true) {
        local_27 = (kind_1 <= 0.0);
    } else {
        local_27 = true;
    }
    bool _e15 = local_27;
    if (_e15) {
        return cIn_4;
    }
    const float4 _e16 = toolAt(wp_17, ppu_8);
    float blur_4 = _e16.w;
    if ((_e16.x > (3.0 * blur_4))) {
        return cIn_4;
    }
    float px_6 = (1.0 / max(ppu_8, 0.001));
    float f_10 = post.toolB.y;
    float a_4 = (1.0 - smoothstep(-(blur_4), blur_4, _e16.x));
    const float _e40 = sqr((_e16.x / (blur_4 + (0.6 * px_6))));
    float spread_3 = (exp(-(_e40)) * clamp((((2.0 * px_6) + 0.08) / blur_4), 0.25, 1.0));
    float edge_2 = (spread_3 * lerp(0.12, 1.0, f_10));
    float4 _e58 = post.tool;
    float2 ax_4 = normalize(_e58.zw);
    float lit_4 = dot(float2(-(ax_4.y), ax_4.x), LAMP_L);
    float4 _e69 = post.tool;
    float side_2 = clamp((dot((wp_17 - _e69.xy), float2(-(ax_4.y), ax_4.x)) / (blur_4 + (0.6 * px_6))), -1.0, 1.0);
    c_13 = cIn_4;
    if ((kind_1 > 1.5)) {
        local_28 = (kind_1 < 2.5);
    } else {
        local_28 = false;
    }
    bool _e92 = local_28;
    if (!(_e92)) {
        local_29 = (kind_1 > 3.5);
    } else {
        local_29 = true;
    }
    bool _e99 = local_29;
    if (_e99) {
        bool rod = (kind_1 > 3.5);
        float bore = (rod ? 0.0 : 0.68);
        float _e117 = post.toolB.w;
        float hw_1 = (rod ? _e117 : lerp(0.34, 1.1, smoothstep(0.0, 12.0, max(_e16.z, 0.0))));
        float4 _e121 = post.tool;
        float2 dw = (wp_17 - _e121.xy);
        float r_10 = ((_e16.z < 0.0) ? length(dw) : abs(dot(dw, float2(-(ax_4.y), ax_4.x))));
        float wb = (blur_4 + (0.6 * px_6));
        const float _e141 = sqr(((r_10 - (bore * hw_1)) / wb));
        float wall = (((exp(-(_e141)) * smoothstep((-2.0 * wb), 0.0, _e16.z)) * a_4) * clamp((((2.0 * px_6) + 0.08) / blur_4), 0.2, 1.0));
        float inWall = (a_4 * smoothstep(((bore * hw_1) - wb), ((bore * hw_1) + wb), r_10));
        float3 _e166 = c_13;
        c_13 = ((_e166 * (1.0 - (0.22 * inWall))) + (float3(0.006, 0.008, 0.009) * inWall));
        if (rod) {
            float3 _e178 = c_13;
            c_13 = (_e178 + (((float3(0.022, 0.026, 0.028) * a_4) * (0.5 + ((0.5 * _e16.y) * _e16.y))) * lerp(0.5, 1.0, f_10)));
        }
        float3 _e197 = c_13;
        c_13 = (_e197 + (((float3(0.15, 0.18, 0.19) * ((spread_3 * lerp(0.5, 1.0, f_10)) + (0.6 * wall))) * (0.75 + ((0.25 * side_2) * lit_4))) * lerp(0.5, 1.0, f_10)));
        float3 _e221 = c_13;
        return _e221;
    }
    const float _e228 = sqr(((_e16.y - (0.45 * lit_4)) / 0.12));
    float hi_4 = (exp(-(_e228)) * smoothstep(-0.1, 0.4, _e16.z));
    body = ((float3(0.005, 0.0055, 0.0065) * (1.3 - ((0.6 * _e16.y) * _e16.y))) + ((float3(0.06, 0.065, 0.07) * hi_4) * f_10));
    if ((kind_1 > 2.5)) {
        float _e261 = post.toolB.z;
        const float _e265 = vnoiseT(wp_17, 7.0, (2.0).xx);
        const float _e274 = vnoiseT(wp_17, 2.3, (5.0).xx);
        float _e278 = post.toolB.z;
        float rime = ((_e261 * (0.5 + (0.5 * _e265))) * smoothstep(0.3, 0.9, (_e274 + (_e278 * 0.5))));
        float3 _e286 = body;
        body = (_e286 + (float3(0.03, 0.035, 0.04) * rime));
    }
    float3 _e293 = c_13;
    float3 _e294 = body;
    c_13 = lerp(_e293, _e294, (a_4 * lerp(0.45, 0.96, f_10)));
    float3 _e300 = c_13;
    c_13 = (_e300 + ((float3(0.09, 0.1, 0.11) * edge_2) * (0.7 + ((0.3 * side_2) * lit_4))));
    float3 _e313 = c_13;
    return _e313;
}

float3 landLit(Lit l_17)
{
    float s_13 = (1.0 - l_17.shadow);
    float sun_3 = pow(clamp((l_17.r * s_13), 0.0, 1.6), 1.4);
    const float _e13 = litGain(l_17, 0.0);
    return ((l_17.k * _e13) * (((1.0).xxx + (float3(1.0, 0.9, 0.7) * (0.6 * sun_3))) + (float3(1.0, 0.7, 0.38) * ((0.5 * l_17.lamp) * s_13))));
}

float3 poolOver(float3 cIn_5, float2 wpIn_1, PoolAt pool_1, float ppu_9, float k_14, float behind_1, float2 surf, Lit l_18)
{
    float3 c_14 = (float3)0;
    bool local_30 = (bool)0;
    float3 mud_1 = (float3)0;
    bool local_31 = (bool)0;
    bool local_32 = (bool)0;
    bool local_33 = (bool)0;
    float tex = 0.0;
    float2 root = (0.0).xx;
    int f_5 = int(0);

    c_14 = cIn_5;
    const float _e10 = litGain(l_18, 0.0);
    float2 _e13 = post.world;
    float2 _e16 = post.world;
    float2 wp_19 = (wpIn_1 - (_e13 * floor((wpIn_1 / _e16))));
    if (true) {
        float _e29 = post.pond.x;
        local_30 = (_e29 < 1.0);
    } else {
        local_30 = false;
    }
    bool _e33 = local_30;
    if (_e33) {
        float3 pd = pool_1.pd;
        float sd_4 = (pd.x / max(length(pd.yz), 0.0001));
        float px_7 = (1.0 / ppu_9);
        float dry = (1.0 - smoothstep(-(px_7), px_7, sd_4));
        if ((dry > 0.0)) {
            mud_1 = pool_1.mud.xyz;
            if ((pool_1.mud.w <= 0.0)) {
                float _e68 = post.pond.x;
                float _e76 = post.parch.x;
                const float3 _e77 = dryGround(wp_19, max((-(pd.x) / max(length(pd.yz), 0.015)), 0.0), float3((_e68 - pd.x), pd.yz), ppu_9, _e76);
                mud_1 = _e77;
            }
            float _e81 = post.weather.w;
            if ((_e81 > 0.0)) {
                float _e87 = post.weather.w;
                const float4 _e94 = mudDrops(wp_19, _e87, 6.0, 1.2, 3.5, 75.0, 0.0, int(0));
                float _e98 = post.weather.w;
                const float4 _e105 = mudDrops(wp_19, _e98, 18.0, 4.0, 10.0, 130.0, 51.0, int(5));
                float wetM = max(_e94.x, _e105.x);
                float3 _e109 = mud_1;
                mud_1 = (_e109 * (lerp((1.0).xxx, float3(0.36, 0.38, 0.42), wetM) * (1.0 - (0.3 * max(_e94.y, _e105.y)))));
                float3 _e126 = mud_1;
                mud_1 = (_e126 * (1.0 - (0.65 * max(_e94.w, _e105.w))));
                float3 _e135 = mud_1;
                const float _e144 = vnoiseT(wp_19, 2.3, (0.0).xx);
                mud_1 = (_e135 + (((float3(0.012, 0.013, 0.014) * wetM) * pow(_e144, 8.0)) + (float3(0.16, 0.165, 0.17) * max(_e94.z, _e105.z))));
            }
            float3 _e158 = c_14;
            float3 _e159 = mud_1;
            const float3 _e160 = landLit(l_18);
            c_14 = (_e158 + ((((_e159 * _e160) * dry) * behind_1) * lerp(1.0, 0.8, k_14)));
        }
        const float _e172 = vnoiseT(wp_19, 0.9, (0.0).xx);
        const float _e180 = vnoiseT(wp_19, 5.3, (2.0).xx);
        const float _e186 = sqr(((0.25 + (0.75 * _e172)) + (0.3 * (_e180 - 0.5))));
        float along_1 = (_e186 * 1.3);
        const float _e196 = vnoiseT(wp_19, 0.7, (9.0).xx);
        const float _e203 = sqr((sd_4 / (max((0.9 * px_7), 0.025) * (0.6 + (1.6 * _e196)))));
        const float _e212 = vnoiseT(wp_19, 0.5, (0.0).xx);
        const float _e221 = sqr((((sd_4 - 0.12) - (0.25 * _e212)) / max((0.9 * px_7), 0.03)));
        const float _e229 = vnoiseT(wp_19, 1.9, (4.0).xx);
        float rim_4 = ((exp(-(_e203)) * along_1) + ((0.15 * exp(-(_e221))) * _e229));
        float rise = ((sd_4 > 0.0) ? (exp((-(sd_4) / 0.22)) * (1.0 - exp((-(sd_4) / max((1.5 * px_7), 0.02))))) : 0.0);
        float sheen = ((sd_4 > 0.0) ? exp((-(sd_4) / 0.9)) : 0.0);
        float3 _e258 = c_14;
        c_14 = (_e258 + ((((float3(0.16, 0.17, 0.18) * rim_4) + ((float3(0.035, 0.04, 0.046) * rise) * along_1)) + (float3(0.006, 0.008, 0.01) * sheen)) * (0.35 + (0.65 * behind_1))));
    }
    if (false) {
        local_31 = ICE;
    } else {
        local_31 = true;
    }
    bool _e291 = local_31;
    if (_e291) {
        const bool _e294 = iceShownAny();
        local_32 = _e294;
    } else {
        local_32 = false;
    }
    bool _e296 = local_32;
    if (_e296) {
        float3 _e297 = c_14;
        c_14 = (_e297 + (pool_1.ice * (0.35 + (0.65 * behind_1))));
    }
    if ((dot(surf, surf) > 0.0)) {
        float tilt = dot(surf, LAMP_L);
        float sl = length(surf);
        float3 _e311 = c_14;
        c_14 = ((_e311 * (1.0 - (0.45 * max(-(tilt), 0.0)))) + (((RIPPLE_SHEEN * (max(tilt, 0.0) + (0.35 * sl))) * (0.4 + (0.6 * behind_1))) * _e10));
    }
    if (true) {
        float _e342 = post.duck.w;
        local_33 = (_e342 > 0.0);
    } else {
        local_33 = false;
    }
    bool _e346 = local_33;
    if (_e346) {
        float4 _e349 = post.duck;
        float4 _e352 = post.duckB;
        float2 _e355 = post.world;
        const float _e356 = duckShade(wp_19, _e349, _e352, _e355);
        float _e360 = post.duckB.y;
        float _e365 = post.simTime;
        float _e371 = post.duckB.y;
        float trail = ((_e360 * 0.37) + (0.35 * sin(((_e365 * 0.031) + _e371))));
        uint2 loop_bound_23 = uint2(4294967295u, 4294967295u);
        bool loop_init_23 = true;
        while(true) {
            if (all(loop_bound_23 == uint2(0u, 0u))) { break; }
            loop_bound_23 -= uint2(loop_bound_23.y == 0u, 1u);
            if (!loop_init_23) {
                int _e568 = f_5;
                f_5 = asint(asuint(_e568) + asuint(int(1)));
            }
            loop_init_23 = false;
            int _e384 = f_5;
            float _e388 = post.duckB.w;
            if ((_e384 <= naga_f2i32(_e388))) {
            } else {
                break;
            }
            {
                float4 _e393 = post.duck;
                float4 _e396 = post.duckB;
                int _e397 = f_5;
                const Frond _e398 = frondOf(_e393, _e396, _e397);
                float2 _e401 = post.world;
                const float3 _e402 = frondAt(wp_19, _e398, _e401);
                if ((_e402.z < 2.5)) {
                    int _e412 = f_5;
                    float _e421 = post.duckB.y;
                    const float4 _e424 = vborder(((((_e402.xy * _e398.L) / (2.2).xx) + ((float(_e412) * 7.0)).xx) + (_e421).xx));
                    float cells_3 = smoothstep(0.0, 0.5, _e424.x);
                    float2 nd = (_e402.xy - float2(-0.7, 0.0));
                    float node_1 = exp((-(dot(nd, nd)) / 0.02));
                    const float _e442 = sqr((_e402.y / 0.05));
                    float rib = ((exp(-(_e442)) * smoothstep(-0.7, -0.3, _e402.x)) * (1.0 - smoothstep(0.4, 0.9, _e402.x)));
                    const float _e462 = sqr(((_e402.z + 0.4) / 1.3));
                    float rim_5 = exp(-(_e462));
                    float _e465 = tex;
                    tex = max(_e465, (((((0.45 + (0.55 * cells_3)) * (1.0 - (0.55 * node_1))) * (1.0 - (0.25 * rib))) * (1.0 - smoothstep(-1.2, 1.2, _e402.z))) + (0.9 * rim_5)));
                }
                float _e494 = post.duck.z;
                float _e498 = post.duckB.y;
                int _e499 = f_5;
                const float _e504 = duckHash((_e498 + (float(_e499) * 2.3)));
                int _e509 = f_5;
                float _e519 = post.world.x;
                float _e523 = post.world.y;
                float rl = min(((_e494 * lerp(2.2, 4.5, _e504)) * ((_e509 == int(3)) ? 0.35 : 1.0)), (0.42 * min(_e519, _e523)));
                float _e534 = post.duckB.y;
                int _e535 = f_5;
                const float _e540 = duckHash((_e534 + (float(_e535) * 4.4)));
                const float2 _e546 = rot2_(float2(1.0, 0.0), (trail + (1.4 * (_e540 - 0.5))));
                float2 _e547 = root;
                float _e559 = post.duckB.y;
                int _e560 = f_5;
                const float2 _e565 = duckRoot(wp_19, (_e398.c - ((_e398.ax * 0.7) * _e398.L)), _e546, rl, 0.75, (_e559 + (float(_e560) * 3.3)), ppu_9);
                root = max(_e547, _e565);
            }
        }
        float _e574 = post.duckB.y;
        const float _e576 = vnoiseT(wp_19, 0.08, (_e574).xx);
        float blot = (0.8 + (0.4 * _e576));
        float3 _e581 = c_14;
        float _e591 = tex;
        float _e597 = post.duck.w;
        c_14 = ((_e581 * (1.0 - (0.88 * _e356))) + ((((float3(0.012, 0.026, 0.008) * _e591) * blot) * _e597) * lerp(0.6, 1.0, k_14)));
        float3 _e604 = c_14;
        float _e606 = root.y;
        float _e612 = post.duck.w;
        float _e622 = root.x;
        float _e632 = post.duck.w;
        c_14 = ((_e604 * (1.0 - ((0.3 * _e606) * _e612))) + ((((float3(0.085, 0.1, 0.08) * _e622) * (1.0 - (0.75 * _e356))) * _e632) * (0.4 + (0.6 * behind_1))));
    }
    float3 _e640 = c_14;
    return _e640;
}

float4 fieldAt(Texture2D<float4> t_4, float2 uv_6)
{
    float4 _e4 = t_4.SampleLevel(samp, uv_6, 0.0);
    return _e4;
}

float3 fieldWater(float4 c_15)
{
    return float3(c_15.z, c_15.w, 0.0);
}

float4 fsComposite(FragmentInput_fsComposite fragmentinput_fscomposite) : SV_Target0
{
    CompVO i = { float4(fragmentinput_fscomposite.pos_7.xyz, 1.0 / fragmentinput_fscomposite.pos_7.w), fragmentinput_fscomposite.uv_7 };
    bool local = (bool)0;
    float2 uv = (float2)0;
    float2 bend = (float2)0;
    Bubbles bub = ConstructBubbles((0.0).xx, 1.0, (0.0).xxx);
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    float3 hdr = (float3)0;
    float spread = 0.0;
    Lit lit_ = (Lit)0;
    float3 c = (float3)0;
    float3 bg = (float3)0;
    PoolAt pool = (PoolAt)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;

    float k_17 = post.optics;
    float2 _e8 = post.res;
    float _e15 = post.res.y;
    float2 q_6 = ((i.pos.xy - (_e8 * 0.5)) / ((_e15 * 0.5)).xx);
    float2 _e22 = post.cam;
    float2 _e27 = post.res;
    float _e33 = post.ppu;
    float2 wp_20 = (_e22 + ((i.pos.xy - (_e27 * 0.5)) / (_e33).xx));
    float _e40 = post.seaLook.z;
    if ((_e40 > 0.5)) {
        float _e48 = post.seaLook.z;
        local = (_e48 < 2.5);
    } else {
        local = false;
    }
    bool _e52 = local;
    if (_e52) {
        const float4 _e55 = fieldAt(fieldC, i.uv);
        const float4 _e65 = fieldAt(fieldB, i.uv);
        float _e72 = post.seaLook.z;
        return float4((clamp(((_e72 < 1.5) ? (0.25 * _e65.z) : (0.5 + (2.5 * dot(_e55.xy, LAMP_L)))), 0.0, 1.0)).xxx, 1.0);
    }
    const float4 _e84 = fieldAt(fieldA, i.uv);
    float2 _e89 = post.res;
    uv = (i.uv + (_e84.zw / _e89));
    bend = _e84.xy;
    if (false) {
        local_1 = HOT;
    } else {
        local_1 = true;
    }
    bool _e110 = local_1;
    if (_e110) {
        float _e115 = post.heatVis;
        local_2 = (_e115 >= 0.0);
    } else {
        local_2 = false;
    }
    bool _e119 = local_2;
    if (_e119) {
        float _e125 = post.ppu;
        float _e131 = post.ppu;
        const float4 _e134 = fieldAt(fieldC, i.uv);
        const float3 _e135 = fieldWater(_e134);
        const Bubbles _e136 = bubblesAt(((wp_20 + _e84.xy) + (_e84.zw / (_e125).xx)), _e131, _e135);
        bub = _e136;
        float2 _e137 = bend;
        float2 _e139 = bub.bend;
        bend = (_e137 + _e139);
    }
    float2 _e141 = uv;
    float2 _e142 = bend;
    float _e145 = post.ppu;
    const float2 _e149 = keepInView((_e142 * _e145), i.pos.xy);
    float2 _e152 = post.res;
    uv = (_e141 + (_e149 / _e152));
    float2 _e155 = uv;
    const float2 _e156 = toolBend(wp_20);
    float2 _e159 = post.res;
    uv = (_e155 + (_e156 / _e159));
    float2 _e164 = uv;
    float4 all_1 = src.SampleLevel(samp, _e164, 0.0);
    float2 _e169 = uv;
    float4 live_1 = liveTex.SampleLevel(samp, _e169, 0.0);
    if ((k_17 > 0.0)) {
        float2 _e177 = uv;
        const float4 _e182 = fieldAt(fieldB, i.uv);
        const float4 _e184 = lensScene(_e177, q_6, wp_20, i.pos.xy, k_17, _e182.w);
        hdr = _e184.xyz;
        spread = _e184.w;
    } else {
        float2 _e187 = uv;
        const float3 _e188 = scene(_e187);
        hdr = _e188;
    }
    float2 _e191 = uv;
    float4 _e193 = bloomTex.SampleLevel(samp, _e191, 0.0);
    float3 bl_1 = _e193.xyz;
    const float4 _e197 = fieldAt(fieldB, i.uv);
    const Lit _e201 = litFrom(_e197.x, _e197.y, _e197.z);
    lit_ = _e201;
    float3 _e203 = hdr;
    float2 _e204 = uv;
    float _e207 = post.ppu;
    float2 _e210 = post.res;
    Lit _e211 = lit_;
    const float _e212 = sunLook(_e211);
    float _e213 = spread;
    const float3 _e214 = lookScene(_e203, _e204, bl_1, _e207, _e210, _e212, _e213);
    hdr = _e214;
    float3 _e215 = hdr;
    float _e218 = post.bloom;
    Lit _e220 = lit_;
    const float _e221 = sunLook(_e220);
    Lit _e229 = lit_;
    const float _e230 = seaFocus(_e197.z, _e229);
    float3 _e233 = lit_.k;
    hdr = (((_e215 + ((bl_1 * _e218) * (1.0 + (0.45 * _e221)))) * _e230) * _e233);
    const float _e235 = cellShare(all_1, live_1);
    float2 _e237 = uv;
    Lit _e238 = lit_;
    float _e241 = post.ppu;
    float2 _e244 = post.res;
    const float _e245 = sunShadow(_e237, _e238, _e241, _e244);
    lit_.shadow = _e245;
    float3 _e246 = hdr;
    const float3 _e247 = lookTone(_e246);
    Lit _e248 = lit_;
    const float3 _e249 = litShow(_e247, _e248, _e235);
    Lit _e250 = lit_;
    const float3 _e251 = sunGrade(_e249, _e250);
    c = _e251;
    float3 _e253 = c;
    const float4 _e258 = fieldAt(fieldC, i.uv);
    const float3 _e260 = mapsOver(_e253, wp_20, i.pos.xy, _e258.z);
    c = _e260;
    float2 uq = (i.uv - (0.5).xx);
    float v_6 = clamp((1.0 - (dot(uq, uq) * 1.1)), 0.0, 1.0);
    bg = lerp(float3(0.0015, 0.0012, 0.0035), float3(0.0055, 0.0045, 0.011), v_6);
    float2 hs_1 = (q_6 - float2(0.35, -0.2));
    float lamp_2 = exp((-(dot(hs_1, hs_1)) * 0.3));
    float4 _e296 = murkTex.SampleLevel(samp, i.uv, 0.0);
    const float3 _e297 = murkLayers(_e296);
    float3 ml = (_e297 * k_17);
    const float _e299 = murkSeen(ml);
    float _e301 = hdr.x;
    float _e303 = hdr.y;
    float _e305 = hdr.z;
    float behind_3 = (1.0 / (1.0 + (24.0 * max(_e301, max(_e303, _e305)))));
    float3 _e314 = bg;
    float3 _e315 = bg;
    const float3 _e327 = murkColor(ml);
    Lit _e328 = lit_;
    const float3 _e329 = floorLit(_e328, _e299);
    bg = (lerp(_e314, (_e315 * lerp(float3(0.85, 0.88, 0.94), float3(1.12, 1.06, 1.0), lamp_2)), k_17) + ((_e327 + (_e329 * k_17)) * behind_3));
    float3 _e334 = c;
    float3 _e345 = bg;
    c = (((_e334 * lerp(0.72, 1.0, v_6)) * lerp(1.0, lerp(0.88, 1.05, lamp_2), k_17)) + _e345);
    float3 _e347 = c;
    float3 _e348 = hdr;
    Lit _e354 = lit_;
    const float _e356 = litGain(_e354, 0.0);
    const float3 _e357 = pondSpecks(_e347, _e348, i.pos.xy, min(1.0, live_1.w), _e356);
    c = _e357;
    const float4 _e360 = fieldAt(fieldC, i.uv);
    if (true) {
        float _e370 = post.pond.x;
        local_3 = (_e370 < 1.0);
    } else {
        local_3 = false;
    }
    bool _e374 = local_3;
    if (_e374) {
        float2 _e378 = post.world;
        float2 _e381 = post.world;
        const float3 _e386 = pondPost((wp_20 - (_e378 * floor((wp_20 / _e381)))));
        pool.pd = _e386;
        float4 _e392 = stoneXf;
        float4 _e396 = stoneXf;
        float4 _e400 = mudCacheTex.SampleLevel(samp, ((i.uv * _e392.xy) + _e396.zw), 0.0);
        pool.mud = float4(_e400.xyz, 1.0);
    }
    if (false) {
        local_4 = ICE;
    } else {
        local_4 = true;
    }
    bool _e412 = local_4;
    if (_e412) {
        float4 _e418 = iceTex.SampleLevel(samp, i.uv, 0.0);
        pool.ice = _e418.xyz;
    }
    float3 _e420 = c;
    PoolAt _e421 = pool;
    float _e424 = post.ppu;
    Lit _e426 = lit_;
    const float3 _e427 = poolOver(_e420, wp_20, _e421, _e424, k_17, behind_3, _e360.xy, _e426);
    c = _e427;
    float3 _e428 = c;
    const float3 _e429 = fieldWater(_e360);
    Bubbles _e430 = bub;
    const float3 _e431 = extremes(_e428, _e429, behind_3, _e430);
    c = _e431;
    float3 _e432 = c;
    const float3 _e433 = shadeOver(_e432, wp_20);
    c = _e433;
    float3 _e434 = c;
    float _e437 = post.ppu;
    const float3 _e438 = instrument(_e434, wp_20, _e437);
    c = _e438;
    float4 op = opticsTex.Load(int3(naga_f2i32(i.pos.xy), int(0)));
    float3 _e445 = c;
    c = (_e445 + (float3(0.0, 0.002, 0.008) * op.x));
    float3 _e453 = c;
    c = (_e453 * op.y);
    float3 _e456 = c;
    c = ((_e456 * (1.0 - (0.12 * op.z))) + (float3(0.003, 0.0031, 0.0036) * op.z));
    float3 _e470 = c;
    const float3 _e479 = lookDisplay(pow(max(_e470, (0.0).xxx), (0.45454547).xxx), i.pos.xy);
    c = _e479;
    float3 _e480 = c;
    float _e485 = post.time;
    const float _e491 = hash12_((i.pos.xy + ((frac(_e485) * 91.7)).xx));
    c = (_e480 + ((((_e491 - 0.5) / 255.0) * 2.0)).xxx);
    float3 _e500 = c;
    const float3 _e503 = sensor(_e500, i.pos.xy, k_17);
    const float3 _e504 = displayOut(_e503);
    return float4(_e504, 1.0);
}
