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

struct Surface {
    float2 shift;
    float2 slope;
    float light;
    float height;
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

struct CompVO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

struct FieldOut {
    float4 a : SV_Target0;
    float4 b : SV_Target1;
    float4 c : SV_Target2;
};

static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);
static const float2 HAZE_RUN = float2(2.2, 1.7);
static const float2 HAZE_SLOPE = float2(1.0, 4.0);
static const float2 HAZE_WARM = float2(1.5, 8.0);
static const float2 HAZE_HOT = float2(30.0, 55.0);
static const bool LEAN = false;

SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState samp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[0]];
cbuffer post : register(b2) { Post post; }
ByteAddressBuffer heatField : register(t11);
Texture2DArray<float4> seaTex : register(t13);
static const SamplerState seaSamp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[14]];
Texture2D<float4> seaField : register(t23);
Texture2D<float4> seaLight : register(t24);

struct FragmentInput_fsField {
    float2 uv : LOC0;
    float4 pos_3 : SV_Position;
};

float sqr(float x)
{
    return (x * x);
}

float2 rot2_(float2 v, float a)
{
    float c_7 = cos(a);
    float s_3 = sin(a);
    return float2(((c_7 * v.x) - (s_3 * v.y)), ((s_3 * v.x) + (c_7 * v.y)));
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

float tideAt(float2 p, float2 world_1, float t, float4 w[4], float4 ph)
{
    float s = 0.0;
    float n = 0.0;
    uint k = 0u;

    float2 u = ((p / world_1) * 6.2831855);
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
            s = (_e17 + (w[min(uint(_e18), 3u)].w * sin(((((w[min(uint(_e21), 3u)].x * u.x) + (w[min(uint(_e26), 3u)].y * u.y)) + (w[min(uint(_e32), 3u)].z * t)) + ph[min(uint(_e37), 3u)]))));
            float _e43 = n;
            uint _e44 = k;
            n = (_e43 + w[min(uint(_e44), 3u)].w);
        }
    }
    float _e51 = s;
    float _e54 = n;
    return smoothstep(0.35, 1.9, ((_e51 * 2.7) / max(_e54, 0.001)));
}

float duckHash(float x_1)
{
    float p_1 = (float)0;

    p_1 = frac((x_1 * 0.1031));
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
    float L_1 = (lf.z * ((k_1 == int(3)) ? lerp(0.25, 0.4, _e60) : lerp(0.45, 0.85, _e53)));
    f.ax = _e47;
    f.L = L_1;
    const float _e77 = duckHash((lb.y + (fk * 7.9)));
    f.W = ((L_1 * lb.z) * lerp(0.9, 1.05, _e77));
    f.c = (node + ((_e47 * 0.72) * L_1));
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
    float x_5 = (dot(_e12, f_1.ax) / f_1.L);
    float _e20 = d_1.y;
    float _e25 = d_1.x;
    float y_3 = (((f_1.ax.x * _e20) - (f_1.ax.y * _e25)) / f_1.L);
    float r = length(float2(x_5, ((y_3 * f_1.L) / (f_1.W * (1.0 + (0.12 * clamp(x_5, -1.0, 1.0)))))));
    return float3(x_5, y_3, ((r - 1.0) * f_1.W));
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
    float2 c_8 = floor(p_5);
    float2 f_2 = frac(p_5);
    float2 w_1 = ((f_2 * f_2) * ((3.0).xx - (2.0 * f_2)));
    const float _e10 = hash12_(c_8);
    const float _e15 = hash12_((c_8 + float2(1.0, 0.0)));
    const float _e22 = hash12_((c_8 + float2(0.0, 1.0)));
    const float _e27 = hash12_((c_8 + float2(1.0, 1.0)));
    return lerp(lerp(_e10, _e15, w_1.x), lerp(_e22, _e27, w_1.x), w_1.y);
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
            float4 w_2 = post.waves[_e12];
            uint _e20 = k_3;
            float ph_1 = ((dot(w_2.xy, p_6) + (w_2.z * time)) + (float(_e20) * 1.7));
            float2 _e25 = v_1;
            v_1 = (_e25 + (float2(w_2.y, -(w_2.x)) * ((cos(ph_1) * w_2.w) / max(length(w_2.xy), 0.0001))));
        }
    }
    float2 _e43 = v_1;
    return _e43;
}

float2 flowNoise(float2 wp_1, float scale)
{
    float2 n_1 = (0.0).xx;
    uint phase = 0u;

    float _e7 = post.simTime;
    const float2 _e8 = postFlowAt(wp_1, _e7);
    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e64 = phase;
            phase = (_e64 + 1u);
        }
        loop_init_3 = false;
        uint _e11 = phase;
        if ((_e11 < 2u)) {
        } else {
            break;
        }
        {
            float _e16 = post.simTime;
            uint _e19 = phase;
            float clock = ((_e16 / 2.5) + (float(_e19) * 0.5));
            float age = frac(clock);
            float2 back_1 = (_e8 * (age * 2.5));
            uint _e33 = phase;
            float2 q = (((wp_1 - back_1) * scale) + float2((frac(((floor(clock) * 0.618034) + (float(_e33) * 0.37))) * 61.0), 3.7));
            float2 _e44 = n_1;
            const float _e45 = vnoise(q);
            const float _e49 = vnoise((q + (9.7).xx));
            n_1 = (_e44 + ((float2(_e45, _e49) - (0.5).xx) * (1.0 - abs(((2.0 * age) - 1.0)))));
        }
    }
    float2 _e66 = n_1;
    return _e66;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint cellIndex(int x_2, int y)
{
    float2 _e4 = post.world;
    int2 g = naga_f2i32(_e4);
    int2 c_9 = int2(x_2, y);
    int2 w_3 = ((c_9 < (int(0)).xx) ? asint(asuint(c_9) + asuint(g)) : ((c_9 >= g) ? asint(asuint(c_9) - asuint(g)) : c_9));
    return ((uint(w_3.y) * uint(g.x)) + uint(w_3.x));
}

float waterCell(int x_3, int y_1)
{
    const uint _e3 = cellIndex(x_3, y_1);
    float _e5 = asfloat(heatField.Load(_e3*4));
    return _e5;
}

float3 waterAt(float2 p_7)
{
    float2 u_1 = (p_7 - (0.5).xx);
    int2 i_2 = naga_f2i32(floor(u_1));
    float2 t_3 = (u_1 - floor(u_1));
    const float _e10 = waterCell(i_2.x, i_2.y);
    const float _e15 = waterCell(asint(asuint(i_2.x) + asuint(int(1))), i_2.y);
    const float _e20 = waterCell(i_2.x, asint(asuint(i_2.y) + asuint(int(1))));
    const float _e27 = waterCell(asint(asuint(i_2.x) + asuint(int(1))), asint(asuint(i_2.y) + asuint(int(1))));
    return float3(lerp(lerp(_e10, _e15, t_3.x), lerp(_e20, _e27, t_3.x), t_3.y), lerp((_e15 - _e10), (_e27 - _e20), t_3.y), lerp((_e20 - _e10), (_e27 - _e15), t_3.x));
}

float gridPost(uint base, int x_4, int y_2)
{
    const uint _e4 = cellIndex(x_4, y_2);
    float _e7 = asfloat(heatField.Load((base + _e4)*4));
    return _e7;
}

float3 fieldPost(uint base_1, float2 p_8)
{
    float h = 0.0;
    float gx = 0.0;
    float gy = 0.0;
    int j = int(0);

    float2 u_2 = (p_8 - (0.5).xx);
    int2 i_3 = naga_f2i32(floor(u_2));
    float2 t_4 = (u_2 - floor(u_2));
    float tx = t_4.x;
    float ty = t_4.y;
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
            const float _e122 = gridPost(base_1, asint(asuint(i_3.x) - asuint(int(1))), asint(asuint(asint(asuint(i_3.y) + asuint(_e118))) - asuint(int(1))));
            int _e125 = j;
            const float _e129 = gridPost(base_1, i_3.x, asint(asuint(asint(asuint(i_3.y) + asuint(_e125))) - asuint(int(1))));
            int _e134 = j;
            const float _e138 = gridPost(base_1, asint(asuint(i_3.x) + asuint(int(1))), asint(asuint(asint(asuint(i_3.y) + asuint(_e134))) - asuint(int(1))));
            int _e143 = j;
            const float _e147 = gridPost(base_1, asint(asuint(i_3.x) + asuint(int(2))), asint(asuint(asint(asuint(i_3.y) + asuint(_e143))) - asuint(int(1))));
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

float2 swayK(float2 k_4)
{
    float2 _e3 = post.world;
    float2 q_1 = ((6.2831855).xx / _e3);
    return (round((k_4 / q_1)) * q_1);
}

float edgeSway(float2 p_9, float2 n_2, float2 flow)
{
    float t_5 = post.simTime;
    float push = clamp((dot(flow, n_2) * 0.5), -0.9, 0.9);
    float4 ph_2 = post.edgePh;
    const float2 _e18 = swayK(float2(0.747, 0.504));
    const float2 _e29 = swayK(float2(-0.252, 0.54600006));
    const float2 _e41 = swayK(float2(0.60899997, -2.0159998));
    float wob = ((sin((dot(p_9, _e18) + ((t_5 * 0.7) + ph_2.x))) * sin((dot(p_9, _e29) - ((t_5 * 0.45) + ph_2.y)))) + (0.5 * sin((dot(p_9, _e41) + ((t_5 * 1.3) + ph_2.z)))));
    return (push + (0.12 * wob));
}

float2 dropFlow(float2 p_10)
{
    float2 v_2 = (0.0).xx;
    uint k_5 = 0u;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    float2 d_2 = (float2)0;

    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e91 = k_5;
            k_5 = (_e91 + 1u);
        }
        loop_init_5 = false;
        uint _e6 = k_5;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_5;
            float4 dr = post.drops[_e11];
            float _e16 = post.simTime;
            float age_1 = (_e16 - dr.z);
            if ((dr.w > 0.0)) {
                local = (age_1 > 0.0);
            } else {
                local = false;
            }
            bool _e27 = local;
            if (_e27) {
                local_1 = (age_1 < 5.0);
            } else {
                local_1 = false;
            }
            bool _e33 = local_1;
            if (_e33) {
                d_2 = (p_10 - dr.xy);
                float2 _e37 = d_2;
                float2 _e40 = post.world;
                float2 _e41 = d_2;
                float2 _e44 = post.world;
                d_2 = (_e37 - (_e40 * round((_e41 / _e44))));
                float2 _e49 = d_2;
                float r_1 = length(_e49);
                float x_6 = ((r_1 - (age_1 * 7.0)) / 2.5);
                float _e59 = post.world.x;
                float _e63 = post.world.y;
                float fade = (1.0 - smoothstep(0.3, 0.45, (r_1 / min(_e59, _e63))));
                float2 _e71 = v_2;
                float2 _e72 = d_2;
                v_2 = (_e71 + ((_e72 / (max(r_1, 0.001)).xx) * (((dr.w * exp((-(x_6) * x_6))) * (1.0 - (age_1 / 5.0))) * fade)));
            }
        }
    }
    float2 _e93 = v_2;
    return _e93;
}

float3 pondPost(float2 p_11)
{
    float3 e = (float3)0;

    const float3 _e2 = fieldPost(524288u, p_11);
    float _e6 = post.pond.x;
    e = float3((_e6 - _e2.x), _e2.yz);
    float gl = length(_e2.yz);
    if ((gl > 1e-5)) {
        float _e17 = e.x;
        float _e23 = post.simTime;
        const float2 _e24 = postFlowAt(p_11, _e23);
        float _e28 = post.weather.x;
        const float2 _e30 = dropFlow(p_11);
        const float _e32 = edgeSway(p_11, (_e2.yz / (gl).xx), ((_e24 * _e28) + _e30));
        e.x = (_e17 + (_e32 * gl));
    }
    float3 _e35 = e;
    return _e35;
}

bool iceShownAny()
{
    float _e2 = asfloat(heatField.Load(10485776));
    return (asuint(_e2) != 0u);
}

IceSeen iceSeen(float2 wp_2)
{
    IceSeen o_1 = (IceSeen)0;

    const float3 _e2 = fieldPost(2097156u, wp_2);
    float g_1 = length(_e2.yz);
    float gl_1 = max(g_1, 0.1);
    o_1.sd = ((0.5 - _e2.x) / gl_1);
    o_1.share = _e2.x;
    o_1.rg = (gl_1 / max(g_1, 0.0001));
    o_1.grad = (_e2.yz / (gl_1).xx);
    float _e24 = o_1.sd;
    float stepIn = clamp((_e24 + 1.1), 0.4, 3.2);
    float2 q_2 = ((wp_2 + ((_e2.yz / (max(g_1, 0.08)).xx) * stepIn)) - (0.5).xx);
    int2 i_4 = naga_f2i32(floor(q_2));
    float2 t_6 = (q_2 - floor(q_2));
    const float _e47 = gridPost(2097156u, i_4.x, i_4.y);
    const float _e53 = gridPost(2097156u, asint(asuint(i_4.x) + asuint(int(1))), i_4.y);
    const float _e61 = gridPost(2097156u, i_4.x, asint(asuint(i_4.y) + asuint(int(1))));
    const float _e69 = gridPost(2097156u, asint(asuint(i_4.x) + asuint(int(1))), asint(asuint(i_4.y) + asuint(int(1))));
    float behind = lerp(lerp(_e47, _e53, t_6.x), lerp(_e61, _e69, t_6.x), t_6.y);
    o_1.reach = smoothstep(0.55, 0.95, behind);
    IceSeen _e78 = o_1;
    const IceSeen iceseen = _e78;
    return iceseen;
}

float boilAt(float T)
{
    return smoothstep(91.0, 99.0, T);
}

void ringWave(float2 d_3, float t_1, float amp, float seed, inout float2 s_1)
{
    float r_2 = length(d_3);
    float2 dir = (d_3 / (max(r_2, 0.0001)).xx);
    float R = (7.0 * t_1);
    const float _e16 = vnoise(((dir * 1.5) + (seed).xx));
    const float _e30 = vnoise(((dir * 4.0) + ((seed * 1.7)).xx));
    const float _e45 = vnoise(((d_3 * 0.8) + (seed).xx));
    float rr = (((r_2 * (1.0 + (0.07 * (_e16 - 0.5)))) + ((0.5 * (_e30 - 0.5)) * min((r_2 / 6.0), 1.0))) + (0.12 * (_e45 - 0.5)));
    float psi = (rr / max(R, 0.001));
    if ((psi > 1.4)) {
        return;
    }
    float ph_3 = ((((6.2832 * psi) * psi) * rr) / 5.1000004);
    const float _e73 = sqr((max((psi - 0.92), 0.0) / 0.13));
    const float _e84 = vnoise((((dir * 2.5) + (seed).xx) + (3.0).xx));
    float _e102 = post.world.x;
    float _e106 = post.world.y;
    float env = (((((smoothstep(0.12, 0.6, psi) * exp(-(_e73))) * (0.15 + (1.6 * pow(_e84, 1.5)))) * amp) / sqrt((1.0 + (r_2 * 0.25)))) * (1.0 - smoothstep(0.3, 0.45, (r_2 / min(_e102, _e106)))));
    float2 _e115 = s_1;
    s_1 = (_e115 + (dir * ((-0.06 * env) * sin(ph_3))));
    return;
}

float4 seaTap(float2 at, float2 L, uint c, float ppu)
{
    float4 _e6 = post.seaDepth;
    float2 p_16 = (at - _e6.yz);
    if (((min(L.x, L.y) * ppu) > 384.0)) {
        float2 q_3 = (((p_16 / L) * 256.0) - (0.5).xx);
        float2 i_5 = floor(q_3);
        float2 f_3 = (q_3 - i_5);
        float2 f2_ = (f_3 * f_3);
        float2 f3_ = (f2_ * f_3);
        float2 w0_ = (((((1.0).xx - (3.0 * f_3)) + (3.0 * f2_)) - f3_) / (6.0).xx);
        float2 w1_ = ((((4.0).xx - (6.0 * f2_)) + (3.0 * f3_)) / (6.0).xx);
        float2 w2_ = (((((1.0).xx + (3.0 * f_3)) + (3.0 * f2_)) - (3.0 * f3_)) / (6.0).xx);
        float2 w3_ = (f3_ / (6.0).xx);
        float2 g0_ = (w0_ + w1_);
        float2 g1_ = (w2_ + w3_);
        float2 a_2 = (((i_5 - (0.5).xx) + (w1_ / g0_)) / (256.0).xx);
        float2 b_1 = (((i_5 + (1.5).xx) + (w3_ / g1_)) / (256.0).xx);
        float4 _e85 = seaTex.SampleLevel(seaSamp, float3(a_2, c), 0.0);
        float4 _e94 = seaTex.SampleLevel(seaSamp, float3(float2(b_1.x, a_2.y), c), 0.0);
        float4 _e106 = seaTex.SampleLevel(seaSamp, float3(float2(a_2.x, b_1.y), c), 0.0);
        float4 _e112 = seaTex.SampleLevel(seaSamp, float3(b_1, c), 0.0);
        return ((((_e85 * g0_.x) + (_e94 * g1_.x)) * g0_.y) + (((_e106 * g0_.x) + (_e112 * g1_.x)) * g1_.y));
    }
    float2 g_2 = ((1.0).xx / (ppu * L));
    float4 _e132 = seaTex.SampleGrad(seaSamp, float3((p_16 / L), c), float2(g_2.x, 0.0), float2(0.0, g_2.y));
    return _e132;
}

float4 seaAt(float2 p_12, float ppu_1)
{
    float4 o_2 = (0.0).xxxx;
    uint c_1 = 0u;

    uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
    bool loop_init_6 = true;
    while(true) {
        if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
        loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
        if (!loop_init_6) {
            uint _e29 = c_1;
            c_1 = (_e29 + 1u);
        }
        loop_init_6 = false;
        uint _e7 = c_1;
        if ((_e7 < 2u)) {
        } else {
            break;
        }
        {
            uint _e12 = c_1;
            float4 L_2 = post.seaC[_e12];
            if ((L_2.w <= 0.0)) {
                continue;
            }
            uint _e19 = c_1;
            const float4 _e20 = seaTap(p_12, L_2.xy, _e19, ppu_1);
            float4 _e21 = o_2;
            o_2 = (_e21 + float4(_e20.xy, (_e20.zw * L_2.z)));
        }
    }
    float4 _e31 = o_2;
    return _e31;
}

float seaHeight(float2 p_13, float ppu_2)
{
    float h_1 = 0.0;
    uint c_2 = 0u;

    uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
    bool loop_init_7 = true;
    while(true) {
        if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
        loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
        if (!loop_init_7) {
            uint _e25 = c_2;
            c_2 = (_e25 + 1u);
        }
        loop_init_7 = false;
        uint _e6 = c_2;
        if ((_e6 < 2u)) {
        } else {
            break;
        }
        {
            uint _e11 = c_2;
            float4 L_3 = post.seaC[_e11];
            if ((L_3.w <= 0.0)) {
                continue;
            }
            float _e17 = h_1;
            const float4 _e20 = seaTap(p_13, L_3.xy, 2u, ppu_2);
            uint _e21 = c_2;
            h_1 = (_e17 + _e20[min(uint(_e21), 3u)]);
        }
    }
    float _e27 = h_1;
    return _e27;
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

float4 seaLevel(float2 at_1, uint c_3, float lev)
{
    float4 _e5 = post.seaDepth;
    float2 p_17 = (at_1 - _e5.yz);
    float n_3 = float((256u >> naga_f2u32(lev)));
    float4 _e15 = post.seaC[c_3];
    float2 q_4 = (((p_17 / _e15.xy) * n_3) - (0.5).xx);
    float2 i_6 = floor(q_4);
    float2 f_4 = (q_4 - i_6);
    float2 f2_1 = (f_4 * f_4);
    float2 f3_1 = (f2_1 * f_4);
    float2 w0_1 = (((((1.0).xx - (3.0 * f_4)) + (3.0 * f2_1)) - f3_1) / (6.0).xx);
    float2 w1_1 = ((((4.0).xx - (6.0 * f2_1)) + (3.0 * f3_1)) / (6.0).xx);
    float2 w2_1 = (((((1.0).xx + (3.0 * f_4)) + (3.0 * f2_1)) - (3.0 * f3_1)) / (6.0).xx);
    float2 w3_1 = (f3_1 / (6.0).xx);
    float2 g0_1 = (w0_1 + w1_1);
    float2 g1_1 = (w2_1 + w3_1);
    float2 a_3 = (((i_6 - (0.5).xx) + (w1_1 / g0_1)) / (n_3).xx);
    float2 b_2 = (((i_6 + (1.5).xx) + (w3_1 / g1_1)) / (n_3).xx);
    float4 _e84 = seaTex.SampleLevel(seaSamp, float3(a_3, c_3), lev);
    float4 _e92 = seaTex.SampleLevel(seaSamp, float3(float2(b_2.x, a_3.y), c_3), lev);
    float4 _e103 = seaTex.SampleLevel(seaSamp, float3(float2(a_3.x, b_2.y), c_3), lev);
    float4 _e108 = seaTex.SampleLevel(seaSamp, float3(b_2, c_3), lev);
    return ((((_e84 * g0_1.x) + (_e92 * g1_1.x)) * g0_1.y) + (((_e103 * g0_1.x) + (_e108 * g1_1.x)) * g1_1.y));
}

float4 seaLow(float2 p_14, float span)
{
    float4 o_3 = (0.0).xxxx;
    uint c_4 = 0u;

    float T_1 = (span * 0.35);
    if ((T_1 >= 16.5)) {
        float4 _e9 = o_3;
        return _e9;
    }
    uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
    bool loop_init_8 = true;
    while(true) {
        if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
        loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
        if (!loop_init_8) {
            uint _e57 = c_4;
            c_4 = (_e57 + 1u);
        }
        loop_init_8 = false;
        uint _e13 = c_4;
        if ((_e13 < 2u)) {
        } else {
            break;
        }
        {
            uint _e18 = c_4;
            float4 L_4 = post.seaC[_e18];
            if ((L_4.w <= 0.0)) {
                continue;
            }
            float lod = max(log2(((T_1 * 256.0) / max(L_4.x, L_4.y))), 0.0);
            if ((lod >= 6.0)) {
                continue;
            }
            float l0_ = floor(lod);
            uint _e35 = c_4;
            const float4 _e36 = seaLevel(p_14, _e35, l0_);
            uint _e37 = c_4;
            const float4 _e40 = seaLevel(p_14, _e37, (l0_ + 1.0));
            float4 t_7 = (lerp(_e36, _e40, (lod - l0_)) * (1.0 - smoothstep(5.0, 6.0, lod)));
            float4 _e49 = o_3;
            o_3 = (_e49 + float4(t_7.xy, (t_7.zw * L_4.z)));
        }
    }
    float4 _e59 = o_3;
    return (_e59 * (1.0 - smoothstep(11.0, 16.5, T_1)));
}

Surface seaSurface(float2 wp_3, float ppu_3, float span_1, bool withHeight)
{
    float2 x0_ = (float2)0;
    int it = int(0);
    Surface o_4 = (Surface)0;

    const float4 _e4 = seaLow(wp_3, span_1);
    x0_ = wp_3;
    float _e10 = post.seaC[0].z;
    if ((_e10 > 0.0)) {
        uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
        bool loop_init_9 = true;
        while(true) {
            if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
            loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
            if (!loop_init_9) {
                int _e25 = it;
                it = asint(asuint(_e25) + asuint(int(1)));
            }
            loop_init_9 = false;
            int _e15 = it;
            if ((_e15 < int(2))) {
            } else {
                break;
            }
            {
                float2 _e18 = x0_;
                const float4 _e19 = seaAt(_e18, ppu_3);
                x0_ = (wp_3 - (_e19.zw - _e4.zw));
            }
        }
    }
    float2 _e27 = x0_;
    const float4 _e28 = seaAt(_e27, ppu_3);
    float2 s_4 = _e28.xy;
    float2 _e31 = x0_;
    const float4 _e35 = seaAt((_e31 + float2(0.4, 0.0)), ppu_3);
    float2 _e39 = x0_;
    const float4 _e43 = seaAt((_e39 + float2(0.0, 0.4)), ppu_3);
    float div = ((((_e35.x - s_4.x) + _e43.y) - s_4.y) / 0.4);
    float _e52 = post.seaHead.w;
    float focus = (1.0 + (_e52 * div));
    float _e60 = post.seaHead.y;
    float stretch = (_e60 * div);
    float _e68 = post.seaHead.y;
    o_4.shift = ((s_4 - _e4.xy) * (_e68 * rsqrt((1.0 + ((stretch * stretch) * 4.0)))));
    float _e81 = post.seaHead.x;
    o_4.slope = (s_4 * _e81);
    float _e88 = post.seaLook.x;
    float _e94 = post.seaLook.y;
    o_4.light = min(rsqrt(((focus * focus) + _e88)), _e94);
    if (withHeight) {
        float2 _e97 = x0_;
        const float _e98 = seaHeight(_e97, ppu_3);
        float _e102 = post.seaDepth.x;
        o_4.height = (_e98 * _e102);
    }
    Surface _e104 = o_4;
    const Surface surface = _e104;
    return surface;
}

float2 ripples(float2 wp_4)
{
    float2 o_5 = (0.0).xx;
    uint k_6 = 0u;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    uint s_2 = (uint)0;
    float2 c_5 = (float2)0;
    float t_2 = (float)0;
    float a_1 = (float)0;
    float2 d_4 = (float2)0;

    uint2 loop_bound_10 = uint2(4294967295u, 4294967295u);
    bool loop_init_10 = true;
    while(true) {
        if (all(loop_bound_10 == uint2(0u, 0u))) { break; }
        loop_bound_10 -= uint2(loop_bound_10.y == 0u, 1u);
        if (!loop_init_10) {
            uint _e133 = k_6;
            k_6 = (_e133 + 1u);
        }
        loop_init_10 = false;
        uint _e6 = k_6;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_6;
            float4 dr_1 = post.drops[_e11];
            float _e16 = post.simTime;
            float age_2 = (_e16 - dr_1.z);
            if ((dr_1.w > 0.0)) {
                local_2 = (age_2 > 0.0);
            } else {
                local_2 = false;
            }
            bool _e27 = local_2;
            if (_e27) {
                local_3 = (age_2 < 5.0);
            } else {
                local_3 = false;
            }
            bool _e33 = local_3;
            if (_e33) {
                float fade_1 = (1.0 - (age_2 / 5.0));
                s_2 = 0u;
                uint2 loop_bound_11 = uint2(4294967295u, 4294967295u);
                bool loop_init_11 = true;
                while(true) {
                    if (all(loop_bound_11 == uint2(0u, 0u))) { break; }
                    loop_bound_11 -= uint2(loop_bound_11.y == 0u, 1u);
                    if (!loop_init_11) {
                        uint _e130 = s_2;
                        s_2 = (_e130 + 1u);
                    }
                    loop_init_11 = false;
                    uint _e40 = s_2;
                    if ((_e40 < 3u)) {
                    } else {
                        break;
                    }
                    {
                        uint _e44 = s_2;
                        const float _e50 = hash12_((dr_1.xy + ((float(_e44) * 7.13)).xx));
                        c_5 = dr_1.xy;
                        t_2 = age_2;
                        a_1 = (dr_1.w * fade_1);
                        uint _e57 = s_2;
                        if ((_e57 > 0u)) {
                            float an = (_e50 * 6.2832);
                            float2 _e62 = c_5;
                            uint _e67 = s_2;
                            const float _e73 = hash12_((dr_1.xy + ((float(_e67) * 3.7)).xx));
                            c_5 = (_e62 + (float2(cos(an), sin(an)) * (1.5 + (5.0 * _e73))));
                            float _e80 = t_2;
                            t_2 = (_e80 - (0.2 + (0.7 * _e50)));
                            float _e86 = a_1;
                            uint _e88 = s_2;
                            const float _e94 = hash12_((dr_1.xy + ((float(_e88) * 1.3)).xx));
                            a_1 = (_e86 * (0.2 + (0.3 * _e94)));
                        }
                        float _e100 = t_2;
                        if ((_e100 > 0.0)) {
                            float2 _e103 = c_5;
                            d_4 = (wp_4 - _e103);
                            float2 _e106 = d_4;
                            float2 _e109 = post.world;
                            float2 _e110 = d_4;
                            float2 _e113 = post.world;
                            d_4 = (_e106 - (_e109 * round((_e110 / _e113))));
                            float2 _e118 = d_4;
                            float _e119 = t_2;
                            float _e120 = a_1;
                            uint _e124 = s_2;
                            ringWave(_e118, _e119, _e120, ((dr_1.x * 0.37) + (float(_e124) * 5.1)), o_5);
                        }
                    }
                }
            }
        }
    }
    float2 _e135 = o_5;
    return _e135;
}

PoolAt poolAt(float2 wpIn)
{
    PoolAt o_6 = (PoolAt)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;

    float2 _e3 = post.world;
    float2 _e6 = post.world;
    float2 wp_12 = (wpIn - (_e3 * floor((wpIn / _e6))));
    if (true) {
        float _e20 = post.pond.x;
        local_4 = (_e20 < 1.0);
    } else {
        local_4 = false;
    }
    bool _e24 = local_4;
    if (_e24) {
        const float3 _e26 = pondPost(wp_12);
        o_6.pd = _e26;
    }
    if (true) {
        const bool _e32 = iceShownAny();
        local_5 = _e32;
    } else {
        local_5 = false;
    }
    bool _e34 = local_5;
    if (_e34) {
        const IceSeen _e36 = iceSeen(wp_12);
        o_6.ic = _e36;
    }
    PoolAt _e37 = o_6;
    const PoolAt poolat = _e37;
    return poolat;
}

float waterRoom(PoolAt pool)
{
    float room = 10000.0;
    bool local_6 = (bool)0;

    if (true) {
        float _e11 = post.pond.x;
        local_6 = (_e11 < 1.0);
    } else {
        local_6 = false;
    }
    bool _e15 = local_6;
    if (_e15) {
        float3 pd = pool.pd;
        float _e17 = room;
        room = min(_e17, (pd.x / max(length(pd.yz), 0.0001)));
    }
    float _e25 = room;
    return _e25;
}

float iceWet(PoolAt pool_1)
{
    bool local_7 = (bool)0;

    if (true) {
        const bool _e6 = iceShownAny();
        local_7 = _e6;
    } else {
        local_7 = false;
    }
    bool _e8 = local_7;
    if (_e8) {
        return (1.0 - smoothstep(0.0, 0.92, pool_1.ic.share));
    }
    return 1.0;
}

float2 keepInside(float2 d_5, float room_1)
{
    float l_1 = length(d_5);
    float span_3 = max(0.8, (6.0 * l_1));
    return (d_5 * smoothstep(0.0, span_3, max(room_1, 0.0)));
}

float viewSpan()
{
    float _e3 = post.res.x;
    float _e7 = post.res.y;
    float _e11 = post.ppu;
    return (max(_e3, _e7) / _e11);
}

Surface surfaceNear(Surface sea_1, float2 wp_5, float room_2, float iw)
{
    Surface o_7 = (Surface)0;

    o_7 = sea_1;
    float wet = (smoothstep(0.0, 0.4, room_2) * iw);
    const float2 _e9 = ripples(wp_5);
    float2 _e12 = o_7.shift;
    const float2 _e16 = keepInside((_e12 + (_e9 * 1.2)), room_2);
    o_7.shift = (_e16 * iw);
    float2 _e20 = o_7.slope;
    o_7.slope = ((_e20 + _e9) * wet);
    float _e25 = o_7.light;
    o_7.light = lerp(1.0, _e25, wet);
    Surface _e28 = o_7;
    const Surface surface_1 = _e28;
    return surface_1;
}

Surface surfaceAt(float2 wp_6, float ppu_4, float span_2, float room_3, float iw_1)
{
    Surface o_8 = (Surface)0;

    o_8.light = 1.0;
    float wet_1 = (smoothstep(0.0, 0.4, room_3) * iw_1);
    if ((wet_1 <= 0.0)) {
        Surface _e14 = o_8;
        const Surface surface_2 = _e14;
        return surface_2;
    }
    float _e18 = post.seaHead.z;
    if ((_e18 > 0.0)) {
        const Surface _e22 = seaSurface(wp_6, ppu_4, span_2, false);
        o_8 = _e22;
    }
    Surface _e23 = o_8;
    const Surface _e24 = surfaceNear(_e23, wp_6, room_3, iw_1);
    const Surface surface_3 = _e24;
    return surface_3;
}

uint2 NagaDimensions2D(Texture2D<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(0, ret.x, ret.y, ret.z);
    return ret.xy;
}

float2 seaFieldUV(float2 pos)
{
    return ((((pos - (0.5).xx) / (4.0).xx) + (0.5).xx) / float2(NagaDimensions2D(seaField)));
}

float seaFieldHeight(float2 pos_1)
{
    const float2 _e3 = seaFieldUV(pos_1);
    float4 _e5 = seaLight.SampleLevel(samp, _e3, 0.0);
    return _e5.y;
}

Surface seaFieldAt(float2 pos_2)
{
    Surface o_9 = (Surface)0;

    const float2 _e1 = seaFieldUV(pos_2);
    float4 f_5 = seaField.SampleLevel(samp, _e1, 0.0);
    o_9.shift = f_5.xy;
    o_9.slope = f_5.zw;
    float4 l_2 = seaLight.SampleLevel(samp, _e1, 0.0);
    o_9.light = l_2.x;
    o_9.height = l_2.y;
    Surface _e19 = o_9;
    const Surface surface_4 = _e19;
    return surface_4;
}

float2 hazeG(float2 c_6)
{
    const float _e1 = hash12_(c_6);
    return ((float2(_e1, frac((_e1 * 37.17))) * 2.0) - (1.0).xx);
}

float2 hazeSlope(float2 p_15)
{
    float2x2 R_1 = float2x2(float2(0.8, 0.6), float2(-0.6, 0.8));
    float2 q_5 = mul(p_15, R_1);
    float2 c_10 = floor(q_5);
    float2 f_6 = frac(q_5);
    float2 w_4 = (((f_6 * f_6) * f_6) * ((f_6 * ((f_6 * 6.0) - (15.0).xx)) + (10.0).xx));
    float2 dw = (((30.0 * f_6) * f_6) * ((f_6 * (f_6 - (2.0).xx)) + (1.0).xx));
    const float2 _e34 = hazeG(c_10);
    const float2 _e39 = hazeG((c_10 + float2(1.0, 0.0)));
    const float2 _e44 = hazeG((c_10 + float2(0.0, 1.0)));
    const float2 _e49 = hazeG((c_10 + float2(1.0, 1.0)));
    float va = dot(_e34, f_6);
    float vb = dot(_e39, (f_6 - float2(1.0, 0.0)));
    float vc = dot(_e44, (f_6 - float2(0.0, 1.0)));
    float vd = dot(_e49, (f_6 - float2(1.0, 1.0)));
    float k_8 = (((va - vb) - vc) + vd);
    float2 d_7 = ((((_e34 + (w_4.x * (_e39 - _e34))) + (w_4.y * (_e44 - _e34))) + ((w_4.x * w_4.y) * (((_e34 - _e39) - _e44) + _e49))) + (dw * float2(((vb - va) + (w_4.y * k_8)), ((vc - va) + (w_4.x * k_8)))));
    return mul(R_1, d_7);
}

float2 hazeRipples(float2 wp_7, float ppu_5)
{
    float2 d_6 = (0.0).xx;
    int i_1 = int(0);

    float o_10 = log2((max(ppu_5, 0.001) / 24.0));
    float k0_ = floor(o_10);
    float t_8 = (o_10 - k0_);
    uint2 loop_bound_12 = uint2(4294967295u, 4294967295u);
    bool loop_init_12 = true;
    while(true) {
        if (all(loop_bound_12 == uint2(0u, 0u))) { break; }
        loop_bound_12 -= uint2(loop_bound_12.y == 0u, 1u);
        if (!loop_init_12) {
            int _e66 = i_1;
            i_1 = asint(asuint(_e66) + asuint(int(1)));
        }
        loop_init_12 = false;
        int _e14 = i_1;
        if ((_e14 < int(2))) {
        } else {
            break;
        }
        {
            int _e17 = i_1;
            float fr = exp2((k0_ + float(_e17)));
            int _e23 = i_1;
            float wt = ((_e23 == int(1)) ? t_8 : (1.0 - t_8));
            if ((wt <= 0.0)) {
                continue;
            }
            float2 q_6 = (wp_7 * fr);
            float _e35 = post.time;
            const float2 _e40 = hazeSlope((q_6 + (float2(0.8, 0.6) * (_e35 * 2.2))));
            float _e48 = post.time;
            const float2 _e56 = hazeSlope((((q_6 * 1.37) + (float2(-0.5, 0.866) * (_e48 * 1.7))) + (17.3).xx));
            float2 _e57 = d_6;
            d_6 = (_e57 + ((_e40 + (_e56 * 0.8)) * ((wt * ppu_5) / fr)));
        }
    }
    float2 _e68 = d_6;
    return _e68;
}

float2 shimmer(float2 wp_8, float3 water_1, float ppu_6)
{
    float2 boil = (0.0).xx;
    bool local_8 = (bool)0;

    float near = min(1.0, (ppu_6 / 120.0));
    const float _e8 = boilAt(water_1.x);
    float roil_1 = (_e8 * near);
    if ((roil_1 > 0.0)) {
        const float2 _e16 = flowNoise(wp_8, 2.5);
        boil = ((roil_1 * _e16) * 5.0);
    }
    float _e22 = post.heatVis;
    if (!((_e22 <= 0.5))) {
        float _e30 = post.heatVis;
        local_8 = (_e30 >= 1.5);
    } else {
        local_8 = true;
    }
    bool _e34 = local_8;
    if (_e34) {
        float2 _e35 = boil;
        return _e35;
    }
    float2 _e38 = post.world;
    float2 _e41 = post.world;
    float2 wq = (wp_8 - (_e38 * floor((wp_8 / _e41))));
    const float3 _e50 = waterAt((wq + float2(3.5, 3.5)));
    const float3 _e56 = waterAt((wq + float2(-3.5, 3.5)));
    const float3 _e63 = waterAt((wq + float2(3.5, -3.5)));
    const float3 _e70 = waterAt((wq + float2(-3.5, -3.5)));
    float about = (0.25 * (((_e50.x + _e56.x) + _e63.x) + _e70.x));
    float warm = max(smoothstep(1.5, 8.0, (water_1.x - about)), smoothstep(30.0, 55.0, water_1.x));
    float s_5 = (min(1.0, (smoothstep(1.0, 4.0, length(water_1.yz)) + warm)) * near);
    if ((s_5 < 0.02)) {
        float2 _e96 = boil;
        return _e96;
    }
    const float2 _e97 = hazeRipples(wp_8, ppu_6);
    float2 _e101 = boil;
    return ((_e97 * (s_5 * 0.08)) + _e101);
}

float lightPassed(float2 wp_9)
{
    float k_7 = (float)0;
    bool local_9 = (bool)0;

    float _e4 = post.pond.z;
    k_7 = _e4;
    if (true) {
        float _e14 = post.duck.w;
        local_9 = (_e14 > 0.0);
    } else {
        local_9 = false;
    }
    bool _e18 = local_9;
    if (_e18) {
        float _e19 = k_7;
        float4 _e22 = post.duck;
        float4 _e25 = post.duckB;
        float2 _e28 = post.world;
        const float _e29 = duckShade(wp_9, _e22, _e25, _e28);
        k_7 = (_e19 * (1.0 - _e29));
    }
    float _e33 = k_7;
    return _e33;
}

float lampAt(float2 wp_10)
{
    float4 _e3 = post.lamp;
    float2 _e6 = post.world;
    const float _e7 = lampOf(wp_10, _e3, _e6);
    return _e7;
}

float lightPost(float2 wp_11, float S)
{
    float _e4 = post.ambient;
    float _e7 = post.ambient;
    float _e13 = post.season;
    const float _e16 = lightPassed(wp_11);
    const float _e18 = lampAt(wp_11);
    const float _e19 = withLamp(((_e4 + (((1.0 - _e7) * S) * _e13)) * _e16), _e18);
    return _e19;
}

FieldOut fsField(FragmentInput_fsField fragmentinput_fsfield)
{
    CompVO i = { float4(fragmentinput_fsfield.pos_3.xyz, 1.0 / fragmentinput_fsfield.pos_3.w), fragmentinput_fsfield.uv };
    Surface surf = (Surface)0;
    float dh = 0.0;
    Surface sea = (Surface)0;
    float3 water = (float3)0;
    float2 roil = (0.0).xx;
    FieldOut o = (FieldOut)0;

    float2 _e4 = post.res;
    float2 pos_4 = (i.uv * _e4);
    float2 _e8 = post.cam;
    float2 _e11 = post.res;
    float _e17 = post.ppu;
    float2 wp_13 = (_e8 + ((pos_4 - (_e11 * 0.5)) / (_e17).xx));
    const PoolAt _e22 = poolAt(wp_13);
    const float _e23 = waterRoom(_e22);
    const float _e24 = iceWet(_e22);
    float _e30 = post.seaLook.w;
    if ((_e30 > 0.5)) {
        surf.light = 1.0;
        float wet_2 = (smoothstep(0.0, 0.4, _e23) * _e24);
        if ((wet_2 > 0.0)) {
            sea.light = 1.0;
            float _e47 = post.seaHead.z;
            if ((_e47 > 0.0)) {
                const Surface _e50 = seaFieldAt(pos_4);
                sea = _e50;
                float _e52 = sea.height;
                float4 _e55 = post.focus;
                float2 _e59 = post.res;
                const float _e61 = seaFieldHeight((_e55.xy * _e59));
                dh = ((_e52 - _e61) * wet_2);
            }
            Surface _e64 = sea;
            const Surface _e65 = surfaceNear(_e64, wp_13, _e23, _e24);
            surf = _e65;
        }
    } else {
        float _e68 = post.ppu;
        const float _e69 = viewSpan();
        const Surface _e70 = surfaceAt(wp_13, _e68, _e69, _e23, _e24);
        surf = _e70;
    }
    float _e74 = post.heat.x;
    water = float3(_e74, 0.0, 0.0);
    float _e84 = post.heatVis;
    if ((_e84 >= 0.0)) {
        float2 _e89 = post.world;
        float2 _e92 = post.world;
        const float3 _e97 = waterAt((wp_13 - (_e89 * floor((wp_13 / _e92)))));
        water = _e97;
        float3 _e98 = water;
        float _e101 = post.ppu;
        const float2 _e102 = shimmer(wp_13, _e98, _e101);
        roil = _e102;
    }
    float2 _e105 = post.world;
    float _e108 = post.simTime;
    float4 _e111[4] = post.tide;
    float4 _e114 = post.tidePh;
    const float _e115 = tideAt(wp_13, _e105, _e108, _e111, _e114);
    const float _e116 = lightPost(wp_13, _e115);
    float2 _e120 = surf.shift;
    float2 _e121 = roil;
    o.a = float4(_e120, _e121);
    const float _e124 = lampAt(wp_13);
    float _e128 = surf.light;
    float _e129 = dh;
    o.b = float4(_e116, max(_e124, 0.0), _e128, _e129);
    float2 _e133 = surf.slope;
    float _e135 = water.x;
    float3 _e136 = water;
    o.c = float4(_e133, _e135, length(_e136.yz));
    FieldOut _e140 = o;
    const FieldOut fieldout = _e140;
    return fieldout;
}
