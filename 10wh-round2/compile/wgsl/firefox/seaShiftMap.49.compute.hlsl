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

static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);
static const bool LEAN = false;

cbuffer post : register(b2) { Post post; }
ByteAddressBuffer heatField : register(t11);
Texture2DArray<float4> seaTex : register(t13);
SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState seaSamp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[14]];
RWByteAddressBuffer shiftMap : register(u15);

float sqr(float x)
{
    return (x * x);
}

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

float vnoise(float2 p_1)
{
    float2 c_6 = floor(p_1);
    float2 f = frac(p_1);
    float2 w = ((f * f) * ((3.0).xx - (2.0 * f)));
    const float _e10 = hash12_(c_6);
    const float _e15 = hash12_((c_6 + float2(1.0, 0.0)));
    const float _e22 = hash12_((c_6 + float2(0.0, 1.0)));
    const float _e27 = hash12_((c_6 + float2(1.0, 1.0)));
    return lerp(lerp(_e10, _e15, w.x), lerp(_e22, _e27, w.x), w.y);
}

float2 postFlowAt(float2 p_2, float time)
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
            float4 w_1 = post.waves[_e12];
            uint _e20 = k;
            float ph = ((dot(w_1.xy, p_2) + (w_1.z * time)) + (float(_e20) * 1.7));
            float2 _e25 = v;
            v = (_e25 + (float2(w_1.y, -(w_1.x)) * ((cos(ph) * w_1.w) / max(length(w_1.xy), 0.0001))));
        }
    }
    float2 _e43 = v;
    return _e43;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint cellIndex(int x_1, int y)
{
    float2 _e4 = post.world;
    int2 g_1 = naga_f2i32(_e4);
    int2 c_7 = int2(x_1, y);
    int2 w_2 = ((c_7 < (int(0)).xx) ? asint(asuint(c_7) + asuint(g_1)) : ((c_7 >= g_1) ? asint(asuint(c_7) - asuint(g_1)) : c_7));
    return ((uint(w_2.y) * uint(g_1.x)) + uint(w_2.x));
}

float gridPost(uint base, int x_2, int y_1)
{
    const uint _e4 = cellIndex(x_2, y_1);
    float _e7 = asfloat(heatField.Load((base + _e4)*4));
    return _e7;
}

float3 fieldPost(uint base_1, float2 p_3)
{
    float h = 0.0;
    float gx = 0.0;
    float gy = 0.0;
    int j = int(0);

    float2 u = (p_3 - (0.5).xx);
    int2 i = naga_f2i32(floor(u));
    float2 t_2 = (u - floor(u));
    float tx = t_2.x;
    float ty = t_2.y;
    float sx = (1.0 - tx);
    float sy = (1.0 - ty);
    float4 wx = (float4(((sx * sx) * sx), (((((3.0 * tx) - 6.0) * tx) * tx) + 4.0), ((((((-3.0 * tx) + 3.0) * tx) + 3.0) * tx) + 1.0), ((tx * tx) * tx)) / (6.0).xxxx);
    float4 dx = (float4((-(sx) * sx), (((3.0 * tx) - 4.0) * tx), ((((-3.0 * tx) + 2.0) * tx) + 1.0), (tx * tx)) * 0.5);
    float4 wy = (float4(((sy * sy) * sy), (((((3.0 * ty) - 6.0) * ty) * ty) + 4.0), ((((((-3.0 * ty) + 3.0) * ty) + 3.0) * ty) + 1.0), ((ty * ty) * ty)) / (6.0).xxxx);
    float4 dy = (float4((-(sy) * sy), (((3.0 * ty) - 4.0) * ty), ((((-3.0 * ty) + 2.0) * ty) + 1.0), (ty * ty)) * 0.5);
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            int _e167 = j;
            j = asint(asuint(_e167) + asuint(int(1)));
        }
        loop_init_1 = false;
        int _e111 = j;
        if ((_e111 < int(4))) {
        } else {
            break;
        }
        {
            int _e118 = j;
            const float _e122 = gridPost(base_1, asint(asuint(i.x) - asuint(int(1))), asint(asuint(asint(asuint(i.y) + asuint(_e118))) - asuint(int(1))));
            int _e125 = j;
            const float _e129 = gridPost(base_1, i.x, asint(asuint(asint(asuint(i.y) + asuint(_e125))) - asuint(int(1))));
            int _e134 = j;
            const float _e138 = gridPost(base_1, asint(asuint(i.x) + asuint(int(1))), asint(asuint(asint(asuint(i.y) + asuint(_e134))) - asuint(int(1))));
            int _e143 = j;
            const float _e147 = gridPost(base_1, asint(asuint(i.x) + asuint(int(2))), asint(asuint(asint(asuint(i.y) + asuint(_e143))) - asuint(int(1))));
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

float2 swayK(float2 k_1)
{
    float2 _e3 = post.world;
    float2 q = ((6.2831855).xx / _e3);
    return (round((k_1 / q)) * q);
}

float edgeSway(float2 p_4, float2 n, float2 flow)
{
    float t_3 = post.simTime;
    float push = clamp((dot(flow, n) * 0.5), -0.9, 0.9);
    float4 ph_1 = post.edgePh;
    const float2 _e18 = swayK(float2(0.747, 0.504));
    const float2 _e29 = swayK(float2(-0.252, 0.54600006));
    const float2 _e41 = swayK(float2(0.60899997, -2.0159998));
    float wob = ((sin((dot(p_4, _e18) + ((t_3 * 0.7) + ph_1.x))) * sin((dot(p_4, _e29) - ((t_3 * 0.45) + ph_1.y)))) + (0.5 * sin((dot(p_4, _e41) + ((t_3 * 1.3) + ph_1.z)))));
    return (push + (0.12 * wob));
}

float2 dropFlow(float2 p_5)
{
    float2 v_1 = (0.0).xx;
    uint k_2 = 0u;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    float2 d = (float2)0;

    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e91 = k_2;
            k_2 = (_e91 + 1u);
        }
        loop_init_2 = false;
        uint _e6 = k_2;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_2;
            float4 dr = post.drops[_e11];
            float _e16 = post.simTime;
            float age = (_e16 - dr.z);
            if ((dr.w > 0.0)) {
                local_1 = (age > 0.0);
            } else {
                local_1 = false;
            }
            bool _e27 = local_1;
            if (_e27) {
                local_2 = (age < 5.0);
            } else {
                local_2 = false;
            }
            bool _e33 = local_2;
            if (_e33) {
                d = (p_5 - dr.xy);
                float2 _e37 = d;
                float2 _e40 = post.world;
                float2 _e41 = d;
                float2 _e44 = post.world;
                d = (_e37 - (_e40 * round((_e41 / _e44))));
                float2 _e49 = d;
                float r = length(_e49);
                float x_3 = ((r - (age * 7.0)) / 2.5);
                float _e59 = post.world.x;
                float _e63 = post.world.y;
                float fade = (1.0 - smoothstep(0.3, 0.45, (r / min(_e59, _e63))));
                float2 _e71 = v_1;
                float2 _e72 = d;
                v_1 = (_e71 + ((_e72 / (max(r, 0.001)).xx) * (((dr.w * exp((-(x_3) * x_3))) * (1.0 - (age / 5.0))) * fade)));
            }
        }
    }
    float2 _e93 = v_1;
    return _e93;
}

float3 pondPost(float2 p_6)
{
    float3 e = (float3)0;

    const float3 _e2 = fieldPost(524288u, p_6);
    float _e6 = post.pond.x;
    e = float3((_e6 - _e2.x), _e2.yz);
    float gl = length(_e2.yz);
    if ((gl > 1e-5)) {
        float _e17 = e.x;
        float _e23 = post.simTime;
        const float2 _e24 = postFlowAt(p_6, _e23);
        float _e28 = post.weather.x;
        const float2 _e30 = dropFlow(p_6);
        const float _e32 = edgeSway(p_6, (_e2.yz / (gl).xx), ((_e24 * _e28) + _e30));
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

IceSeen iceSeen(float2 wp)
{
    IceSeen o = (IceSeen)0;

    const float3 _e2 = fieldPost(2097156u, wp);
    float g_2 = length(_e2.yz);
    float gl_1 = max(g_2, 0.1);
    o.sd = ((0.5 - _e2.x) / gl_1);
    o.share = _e2.x;
    o.rg = (gl_1 / max(g_2, 0.0001));
    o.grad = (_e2.yz / (gl_1).xx);
    float _e24 = o.sd;
    float stepIn = clamp((_e24 + 1.1), 0.4, 3.2);
    float2 q_1 = ((wp + ((_e2.yz / (max(g_2, 0.08)).xx) * stepIn)) - (0.5).xx);
    int2 i_1 = naga_f2i32(floor(q_1));
    float2 t_4 = (q_1 - floor(q_1));
    const float _e47 = gridPost(2097156u, i_1.x, i_1.y);
    const float _e53 = gridPost(2097156u, asint(asuint(i_1.x) + asuint(int(1))), i_1.y);
    const float _e61 = gridPost(2097156u, i_1.x, asint(asuint(i_1.y) + asuint(int(1))));
    const float _e69 = gridPost(2097156u, asint(asuint(i_1.x) + asuint(int(1))), asint(asuint(i_1.y) + asuint(int(1))));
    float behind = lerp(lerp(_e47, _e53, t_4.x), lerp(_e61, _e69, t_4.x), t_4.y);
    o.reach = smoothstep(0.55, 0.95, behind);
    IceSeen _e78 = o;
    const IceSeen iceseen = _e78;
    return iceseen;
}

void ringWave(float2 d_1, float t, float amp, float seed, inout float2 s)
{
    float r_1 = length(d_1);
    float2 dir = (d_1 / (max(r_1, 0.0001)).xx);
    float R = (7.0 * t);
    const float _e16 = vnoise(((dir * 1.5) + (seed).xx));
    const float _e30 = vnoise(((dir * 4.0) + ((seed * 1.7)).xx));
    const float _e45 = vnoise(((d_1 * 0.8) + (seed).xx));
    float rr = (((r_1 * (1.0 + (0.07 * (_e16 - 0.5)))) + ((0.5 * (_e30 - 0.5)) * min((r_1 / 6.0), 1.0))) + (0.12 * (_e45 - 0.5)));
    float psi = (rr / max(R, 0.001));
    if ((psi > 1.4)) {
        return;
    }
    float ph_2 = ((((6.2832 * psi) * psi) * rr) / 5.1000004);
    const float _e73 = sqr((max((psi - 0.92), 0.0) / 0.13));
    const float _e84 = vnoise((((dir * 2.5) + (seed).xx) + (3.0).xx));
    float _e102 = post.world.x;
    float _e106 = post.world.y;
    float env = (((((smoothstep(0.12, 0.6, psi) * exp(-(_e73))) * (0.15 + (1.6 * pow(_e84, 1.5)))) * amp) / sqrt((1.0 + (r_1 * 0.25)))) * (1.0 - smoothstep(0.3, 0.45, (r_1 / min(_e102, _e106)))));
    float2 _e115 = s;
    s = (_e115 + (dir * ((-0.06 * env) * sin(ph_2))));
    return;
}

float4 seaTap(float2 at, float2 L, uint c, float ppu)
{
    float4 _e6 = post.seaDepth;
    float2 p_10 = (at - _e6.yz);
    if (((min(L.x, L.y) * ppu) > 384.0)) {
        float2 q_2 = (((p_10 / L) * 256.0) - (0.5).xx);
        float2 i_2 = floor(q_2);
        float2 f_1 = (q_2 - i_2);
        float2 f2_ = (f_1 * f_1);
        float2 f3_ = (f2_ * f_1);
        float2 w0_ = (((((1.0).xx - (3.0 * f_1)) + (3.0 * f2_)) - f3_) / (6.0).xx);
        float2 w1_ = ((((4.0).xx - (6.0 * f2_)) + (3.0 * f3_)) / (6.0).xx);
        float2 w2_ = (((((1.0).xx + (3.0 * f_1)) + (3.0 * f2_)) - (3.0 * f3_)) / (6.0).xx);
        float2 w3_ = (f3_ / (6.0).xx);
        float2 g0_ = (w0_ + w1_);
        float2 g1_ = (w2_ + w3_);
        float2 a_1 = (((i_2 - (0.5).xx) + (w1_ / g0_)) / (256.0).xx);
        float2 b = (((i_2 + (1.5).xx) + (w3_ / g1_)) / (256.0).xx);
        float4 _e85 = seaTex.SampleLevel(seaSamp, float3(a_1, c), 0.0);
        float4 _e94 = seaTex.SampleLevel(seaSamp, float3(float2(b.x, a_1.y), c), 0.0);
        float4 _e106 = seaTex.SampleLevel(seaSamp, float3(float2(a_1.x, b.y), c), 0.0);
        float4 _e112 = seaTex.SampleLevel(seaSamp, float3(b, c), 0.0);
        return ((((_e85 * g0_.x) + (_e94 * g1_.x)) * g0_.y) + (((_e106 * g0_.x) + (_e112 * g1_.x)) * g1_.y));
    }
    float2 g_3 = ((1.0).xx / (ppu * L));
    float4 _e132 = seaTex.SampleGrad(seaSamp, float3((p_10 / L), c), float2(g_3.x, 0.0), float2(0.0, g_3.y));
    return _e132;
}

float4 seaAt(float2 p_7, float ppu_1)
{
    float4 o_1 = (0.0).xxxx;
    uint c_1 = 0u;

    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e29 = c_1;
            c_1 = (_e29 + 1u);
        }
        loop_init_3 = false;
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
            const float4 _e20 = seaTap(p_7, L_1.xy, _e19, ppu_1);
            float4 _e21 = o_1;
            o_1 = (_e21 + float4(_e20.xy, (_e20.zw * L_1.z)));
        }
    }
    float4 _e31 = o_1;
    return _e31;
}

float seaHeight(float2 p_8, float ppu_2)
{
    float h_1 = 0.0;
    uint c_2 = 0u;

    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_4) {
            uint _e25 = c_2;
            c_2 = (_e25 + 1u);
        }
        loop_init_4 = false;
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
            float _e17 = h_1;
            const float4 _e20 = seaTap(p_8, L_2.xy, 2u, ppu_2);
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
    float2 p_11 = (at_1 - _e5.yz);
    float n_1 = float((256u >> naga_f2u32(lev)));
    float4 _e15 = post.seaC[c_3];
    float2 q_3 = (((p_11 / _e15.xy) * n_1) - (0.5).xx);
    float2 i_3 = floor(q_3);
    float2 f_2 = (q_3 - i_3);
    float2 f2_1 = (f_2 * f_2);
    float2 f3_1 = (f2_1 * f_2);
    float2 w0_1 = (((((1.0).xx - (3.0 * f_2)) + (3.0 * f2_1)) - f3_1) / (6.0).xx);
    float2 w1_1 = ((((4.0).xx - (6.0 * f2_1)) + (3.0 * f3_1)) / (6.0).xx);
    float2 w2_1 = (((((1.0).xx + (3.0 * f_2)) + (3.0 * f2_1)) - (3.0 * f3_1)) / (6.0).xx);
    float2 w3_1 = (f3_1 / (6.0).xx);
    float2 g0_1 = (w0_1 + w1_1);
    float2 g1_1 = (w2_1 + w3_1);
    float2 a_2 = (((i_3 - (0.5).xx) + (w1_1 / g0_1)) / (n_1).xx);
    float2 b_1 = (((i_3 + (1.5).xx) + (w3_1 / g1_1)) / (n_1).xx);
    float4 _e84 = seaTex.SampleLevel(seaSamp, float3(a_2, c_3), lev);
    float4 _e92 = seaTex.SampleLevel(seaSamp, float3(float2(b_1.x, a_2.y), c_3), lev);
    float4 _e103 = seaTex.SampleLevel(seaSamp, float3(float2(a_2.x, b_1.y), c_3), lev);
    float4 _e108 = seaTex.SampleLevel(seaSamp, float3(b_1, c_3), lev);
    return ((((_e84 * g0_1.x) + (_e92 * g1_1.x)) * g0_1.y) + (((_e103 * g0_1.x) + (_e108 * g1_1.x)) * g1_1.y));
}

float4 seaLow(float2 p_9, float span)
{
    float4 o_2 = (0.0).xxxx;
    uint c_4 = 0u;

    float T = (span * 0.35);
    if ((T >= 16.5)) {
        float4 _e9 = o_2;
        return _e9;
    }
    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e57 = c_4;
            c_4 = (_e57 + 1u);
        }
        loop_init_5 = false;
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
            const float4 _e36 = seaLevel(p_9, _e35, l0_);
            uint _e37 = c_4;
            const float4 _e40 = seaLevel(p_9, _e37, (l0_ + 1.0));
            float4 t_5 = (lerp(_e36, _e40, (lod - l0_)) * (1.0 - smoothstep(5.0, 6.0, lod)));
            float4 _e49 = o_2;
            o_2 = (_e49 + float4(t_5.xy, (t_5.zw * L_3.z)));
        }
    }
    float4 _e59 = o_2;
    return (_e59 * (1.0 - smoothstep(11.0, 16.5, T)));
}

Surface seaSurface(float2 wp_1, float ppu_3, float span_1, bool withHeight)
{
    float2 x0_ = (float2)0;
    int it = int(0);
    Surface o_3 = (Surface)0;

    const float4 _e4 = seaLow(wp_1, span_1);
    x0_ = wp_1;
    float _e10 = post.seaC[0].z;
    if ((_e10 > 0.0)) {
        uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
        bool loop_init_6 = true;
        while(true) {
            if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
            loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
            if (!loop_init_6) {
                int _e25 = it;
                it = asint(asuint(_e25) + asuint(int(1)));
            }
            loop_init_6 = false;
            int _e15 = it;
            if ((_e15 < int(2))) {
            } else {
                break;
            }
            {
                float2 _e18 = x0_;
                const float4 _e19 = seaAt(_e18, ppu_3);
                x0_ = (wp_1 - (_e19.zw - _e4.zw));
            }
        }
    }
    float2 _e27 = x0_;
    const float4 _e28 = seaAt(_e27, ppu_3);
    float2 s_2 = _e28.xy;
    float2 _e31 = x0_;
    const float4 _e35 = seaAt((_e31 + float2(0.4, 0.0)), ppu_3);
    float2 _e39 = x0_;
    const float4 _e43 = seaAt((_e39 + float2(0.0, 0.4)), ppu_3);
    float div = ((((_e35.x - s_2.x) + _e43.y) - s_2.y) / 0.4);
    float _e52 = post.seaHead.w;
    float focus = (1.0 + (_e52 * div));
    float _e60 = post.seaHead.y;
    float stretch = (_e60 * div);
    float _e68 = post.seaHead.y;
    o_3.shift = ((s_2 - _e4.xy) * (_e68 * rsqrt((1.0 + ((stretch * stretch) * 4.0)))));
    float _e81 = post.seaHead.x;
    o_3.slope = (s_2 * _e81);
    float _e88 = post.seaLook.x;
    float _e94 = post.seaLook.y;
    o_3.light = min(rsqrt(((focus * focus) + _e88)), _e94);
    if (withHeight) {
        float2 _e97 = x0_;
        const float _e98 = seaHeight(_e97, ppu_3);
        float _e102 = post.seaDepth.x;
        o_3.height = (_e98 * _e102);
    }
    Surface _e104 = o_3;
    const Surface surface = _e104;
    return surface;
}

float2 ripples(float2 wp_2)
{
    float2 o_4 = (0.0).xx;
    uint k_3 = 0u;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    uint s_1 = (uint)0;
    float2 c_5 = (float2)0;
    float t_1 = (float)0;
    float a = (float)0;
    float2 d_2 = (float2)0;

    uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
    bool loop_init_7 = true;
    while(true) {
        if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
        loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
        if (!loop_init_7) {
            uint _e133 = k_3;
            k_3 = (_e133 + 1u);
        }
        loop_init_7 = false;
        uint _e6 = k_3;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_3;
            float4 dr_1 = post.drops[_e11];
            float _e16 = post.simTime;
            float age_1 = (_e16 - dr_1.z);
            if ((dr_1.w > 0.0)) {
                local_3 = (age_1 > 0.0);
            } else {
                local_3 = false;
            }
            bool _e27 = local_3;
            if (_e27) {
                local_4 = (age_1 < 5.0);
            } else {
                local_4 = false;
            }
            bool _e33 = local_4;
            if (_e33) {
                float fade_1 = (1.0 - (age_1 / 5.0));
                s_1 = 0u;
                uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
                bool loop_init_8 = true;
                while(true) {
                    if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
                    loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
                    if (!loop_init_8) {
                        uint _e130 = s_1;
                        s_1 = (_e130 + 1u);
                    }
                    loop_init_8 = false;
                    uint _e40 = s_1;
                    if ((_e40 < 3u)) {
                    } else {
                        break;
                    }
                    {
                        uint _e44 = s_1;
                        const float _e50 = hash12_((dr_1.xy + ((float(_e44) * 7.13)).xx));
                        c_5 = dr_1.xy;
                        t_1 = age_1;
                        a = (dr_1.w * fade_1);
                        uint _e57 = s_1;
                        if ((_e57 > 0u)) {
                            float an = (_e50 * 6.2832);
                            float2 _e62 = c_5;
                            uint _e67 = s_1;
                            const float _e73 = hash12_((dr_1.xy + ((float(_e67) * 3.7)).xx));
                            c_5 = (_e62 + (float2(cos(an), sin(an)) * (1.5 + (5.0 * _e73))));
                            float _e80 = t_1;
                            t_1 = (_e80 - (0.2 + (0.7 * _e50)));
                            float _e86 = a;
                            uint _e88 = s_1;
                            const float _e94 = hash12_((dr_1.xy + ((float(_e88) * 1.3)).xx));
                            a = (_e86 * (0.2 + (0.3 * _e94)));
                        }
                        float _e100 = t_1;
                        if ((_e100 > 0.0)) {
                            float2 _e103 = c_5;
                            d_2 = (wp_2 - _e103);
                            float2 _e106 = d_2;
                            float2 _e109 = post.world;
                            float2 _e110 = d_2;
                            float2 _e113 = post.world;
                            d_2 = (_e106 - (_e109 * round((_e110 / _e113))));
                            float2 _e118 = d_2;
                            float _e119 = t_1;
                            float _e120 = a;
                            uint _e124 = s_1;
                            ringWave(_e118, _e119, _e120, ((dr_1.x * 0.37) + (float(_e124) * 5.1)), o_4);
                        }
                    }
                }
            }
        }
    }
    float2 _e135 = o_4;
    return _e135;
}

PoolAt poolAt(float2 wpIn)
{
    PoolAt o_5 = (PoolAt)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;

    float2 _e3 = post.world;
    float2 _e6 = post.world;
    float2 wp_5 = (wpIn - (_e3 * floor((wpIn / _e6))));
    if (true) {
        float _e20 = post.pond.x;
        local_5 = (_e20 < 1.0);
    } else {
        local_5 = false;
    }
    bool _e24 = local_5;
    if (_e24) {
        const float3 _e26 = pondPost(wp_5);
        o_5.pd = _e26;
    }
    if (true) {
        const bool _e32 = iceShownAny();
        local_6 = _e32;
    } else {
        local_6 = false;
    }
    bool _e34 = local_6;
    if (_e34) {
        const IceSeen _e36 = iceSeen(wp_5);
        o_5.ic = _e36;
    }
    PoolAt _e37 = o_5;
    const PoolAt poolat = _e37;
    return poolat;
}

float waterRoom(PoolAt pool)
{
    float room = 10000.0;
    bool local_7 = (bool)0;

    if (true) {
        float _e11 = post.pond.x;
        local_7 = (_e11 < 1.0);
    } else {
        local_7 = false;
    }
    bool _e15 = local_7;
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
    bool local_8 = (bool)0;

    if (true) {
        const bool _e6 = iceShownAny();
        local_8 = _e6;
    } else {
        local_8 = false;
    }
    bool _e8 = local_8;
    if (_e8) {
        return (1.0 - smoothstep(0.0, 0.92, pool_1.ic.share));
    }
    return 1.0;
}

float2 keepInside(float2 d_3, float room_1)
{
    float l = length(d_3);
    float span_3 = max(0.8, (6.0 * l));
    return (d_3 * smoothstep(0.0, span_3, max(room_1, 0.0)));
}

float keepAxis(float d_4, float lo, float hi, float band)
{
    float e_1 = (0.01 * band);
    float up = (0.5 * (d_4 + sqrt(((d_4 * d_4) + (e_1 * e_1)))));
    float dn = (up - d_4);
    return ((up * smoothstep(0.0, max(band, (6.0 * up)), hi)) - (dn * smoothstep(0.0, max(band, (6.0 * dn)), lo)));
}

float2 keepInFrame(float2 d_5, float2 lo_1, float2 hi_1, float band_1)
{
    const float _e11 = keepAxis(d_5.x, max(lo_1.x, 0.0), max(hi_1.x, 0.0), band_1);
    const float _e19 = keepAxis(d_5.y, max(lo_1.y, 0.0), max(hi_1.y, 0.0), band_1);
    return float2(_e11, _e19);
}

float2 keepInView(float2 d_6, float2 pos)
{
    float2 _e4 = post.res;
    float _e9 = post.res.y;
    const float2 _e12 = keepInFrame(d_6, pos, (_e4 - pos), (0.1 * _e9));
    return _e12;
}

float viewSpan()
{
    float _e3 = post.res.x;
    float _e7 = post.res.y;
    float _e11 = post.ppu;
    return (max(_e3, _e7) / _e11);
}

Surface surfaceNear(Surface sea, float2 wp_3, float room_2, float iw)
{
    Surface o_6 = (Surface)0;

    o_6 = sea;
    float wet = (smoothstep(0.0, 0.4, room_2) * iw);
    const float2 _e9 = ripples(wp_3);
    float2 _e12 = o_6.shift;
    const float2 _e16 = keepInside((_e12 + (_e9 * 1.2)), room_2);
    o_6.shift = (_e16 * iw);
    float2 _e20 = o_6.slope;
    o_6.slope = ((_e20 + _e9) * wet);
    float _e25 = o_6.light;
    o_6.light = lerp(1.0, _e25, wet);
    Surface _e28 = o_6;
    const Surface surface_1 = _e28;
    return surface_1;
}

Surface surfaceAt(float2 wp_4, float ppu_4, float span_2, float room_3, float iw_1)
{
    Surface o_7 = (Surface)0;

    o_7.light = 1.0;
    float wet_1 = (smoothstep(0.0, 0.4, room_3) * iw_1);
    if ((wet_1 <= 0.0)) {
        Surface _e14 = o_7;
        const Surface surface_2 = _e14;
        return surface_2;
    }
    float _e18 = post.seaHead.z;
    if ((_e18 > 0.0)) {
        const Surface _e22 = seaSurface(wp_4, ppu_4, span_2, false);
        o_7 = _e22;
    }
    Surface _e23 = o_7;
    const Surface _e24 = surfaceNear(_e23, wp_4, room_3, iw_1);
    const Surface surface_3 = _e24;
    return surface_3;
}

[numthreads(8, 8, 1)]
void seaShiftMap(uint3 g : SV_DispatchThreadID)
{
    bool local = (bool)0;

    if (!((g.x >= 64u))) {
        local = (g.y >= 36u);
    } else {
        local = true;
    }
    bool _e11 = local;
    if (_e11) {
        return;
    }
    float2 _e23 = post.res;
    float2 px = (((float2(g.xy) + (0.5).xx) / float2(64.0, 36.0)) * _e23);
    float2 _e27 = post.cam;
    float2 _e30 = post.res;
    float _e36 = post.ppu;
    float2 wp_6 = (_e27 + ((px - (_e30 * 0.5)) / (_e36).xx));
    const PoolAt _e40 = poolAt(wp_6);
    float _e43 = post.ppu;
    const float _e44 = viewSpan();
    const float _e45 = waterRoom(_e40);
    const float _e46 = iceWet(_e40);
    const Surface _e47 = surfaceAt(wp_6, _e43, _e44, _e45, _e46);
    float _e58 = post.ppu;
    const float2 _e60 = keepInView((_e47.shift * _e58), px);
    shiftMap.Store2(((g.y * 64u) + g.x)*8, asuint(_e60));
    return;
}
