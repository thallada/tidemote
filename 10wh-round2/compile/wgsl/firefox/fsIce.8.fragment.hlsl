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

struct CompVO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
};

static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);
static const float2 LAMP_L = float2(-0.5524, -0.8336);

cbuffer post : register(b2) { Post post; }
ByteAddressBuffer heatField : register(t11);
static float iceRes = 1.0;

struct FragmentInput_fsIce {
    float2 uv : LOC0;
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

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint cellIndex(int x_2, int y_1)
{
    float2 _e4 = post.world;
    int2 g = naga_f2i32(_e4);
    int2 c_5 = int2(x_2, y_1);
    int2 w = ((c_5 < (int(0)).xx) ? asint(asuint(c_5) + asuint(g)) : ((c_5 >= g) ? asint(asuint(c_5) - asuint(g)) : c_5));
    return ((uint(w.y) * uint(g.x)) + uint(w.x));
}

float waterCell(int x_3, int y_2)
{
    const uint _e3 = cellIndex(x_3, y_2);
    float _e5 = asfloat(heatField.Load(_e3*4));
    return _e5;
}

float3 waterAt(float2 p_1)
{
    float2 u_2 = (p_1 - (0.5).xx);
    int2 i_1 = naga_f2i32(floor(u_2));
    float2 t_1 = (u_2 - floor(u_2));
    const float _e10 = waterCell(i_1.x, i_1.y);
    const float _e15 = waterCell(asint(asuint(i_1.x) + asuint(int(1))), i_1.y);
    const float _e20 = waterCell(i_1.x, asint(asuint(i_1.y) + asuint(int(1))));
    const float _e27 = waterCell(asint(asuint(i_1.x) + asuint(int(1))), asint(asuint(i_1.y) + asuint(int(1))));
    return float3(lerp(lerp(_e10, _e15, t_1.x), lerp(_e20, _e27, t_1.x), t_1.y), lerp((_e15 - _e10), (_e27 - _e20), t_1.y), lerp((_e20 - _e10), (_e27 - _e15), t_1.x));
}

float gridPost(uint base, int x_4, int y_3)
{
    const uint _e4 = cellIndex(x_4, y_3);
    float _e7 = asfloat(heatField.Load((base + _e4)*4));
    return _e7;
}

float3 fieldPost(uint base_1, float2 p_2)
{
    float h = 0.0;
    float gx = 0.0;
    float gy = 0.0;
    int j = int(0);

    float2 u_3 = (p_2 - (0.5).xx);
    int2 i_2 = naga_f2i32(floor(u_3));
    float2 t_2 = (u_3 - floor(u_3));
    float tx = t_2.x;
    float ty = t_2.y;
    float sx = (1.0 - tx);
    float sy = (1.0 - ty);
    float4 wx = (float4(((sx * sx) * sx), (((((3.0 * tx) - 6.0) * tx) * tx) + 4.0), ((((((-3.0 * tx) + 3.0) * tx) + 3.0) * tx) + 1.0), ((tx * tx) * tx)) / (6.0).xxxx);
    float4 dx = (float4((-(sx) * sx), (((3.0 * tx) - 4.0) * tx), ((((-3.0 * tx) + 2.0) * tx) + 1.0), (tx * tx)) * 0.5);
    float4 wy = (float4(((sy * sy) * sy), (((((3.0 * ty) - 6.0) * ty) * ty) + 4.0), ((((((-3.0 * ty) + 3.0) * ty) + 3.0) * ty) + 1.0), ((ty * ty) * ty)) / (6.0).xxxx);
    float4 dy = (float4((-(sy) * sy), (((3.0 * ty) - 4.0) * ty), ((((-3.0 * ty) + 2.0) * ty) + 1.0), (ty * ty)) * 0.5);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            int _e167 = j;
            j = asint(asuint(_e167) + asuint(int(1)));
        }
        loop_init = false;
        int _e111 = j;
        if ((_e111 < int(4))) {
        } else {
            break;
        }
        {
            int _e118 = j;
            const float _e122 = gridPost(base_1, asint(asuint(i_2.x) - asuint(int(1))), asint(asuint(asint(asuint(i_2.y) + asuint(_e118))) - asuint(int(1))));
            int _e125 = j;
            const float _e129 = gridPost(base_1, i_2.x, asint(asuint(asint(asuint(i_2.y) + asuint(_e125))) - asuint(int(1))));
            int _e134 = j;
            const float _e138 = gridPost(base_1, asint(asuint(i_2.x) + asuint(int(1))), asint(asuint(asint(asuint(i_2.y) + asuint(_e134))) - asuint(int(1))));
            int _e143 = j;
            const float _e147 = gridPost(base_1, asint(asuint(i_2.x) + asuint(int(2))), asint(asuint(asint(asuint(i_2.y) + asuint(_e143))) - asuint(int(1))));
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

float2 tileN(float S)
{
    float2 _e3 = post.world;
    return max(round((_e3 / (S).xx)), (1.0).xx);
}

float2 wrapL(float2 c_1, float2 n)
{
    return (c_1 - (n * floor((c_1 / n))));
}

float vnoiseT(float2 wp, float f, float2 o)
{
    const float2 _e5 = tileN((1.0 / f));
    float2 _e8 = post.world;
    float2 p_3 = ((wp * (_e5 / _e8)) + o);
    float2 c_6 = floor(p_3);
    float2 t_3 = (p_3 - c_6);
    float2 w_1 = ((t_3 * t_3) * ((3.0).xx - (2.0 * t_3)));
    const float2 _e21 = wrapL(c_6, _e5);
    float2 c1_ = (((_e21 + (1.0).xx) >= _e5) ? (0.0).xx : (_e21 + (1.0).xx));
    const float _e32 = hash12_(_e21);
    const float _e36 = hash12_(float2(c1_.x, _e21.y));
    const float _e42 = hash12_(float2(_e21.x, c1_.y));
    const float _e43 = hash12_(c1_);
    return lerp(lerp(_e32, _e36, w_1.x), lerp(_e42, _e43, w_1.x), w_1.y);
}

float fbm3T(float2 wp_1, float f_1, float2 o_1)
{
    const float _e3 = vnoiseT(wp_1, f_1, o_1);
    const float _e13 = vnoiseT(wp_1, (f_1 * 2.03), ((o_1 * 2.03) + (1.7).xx));
    const float _e24 = vnoiseT(wp_1, (f_1 * 4.07), ((o_1 * 4.07) + (3.1).xx));
    return (((_e3 * 0.5) + (_e13 * 0.3)) + (_e24 * 0.2));
}

bool iceShownAny()
{
    float _e2 = asfloat(heatField.Load(10485776));
    return (asuint(_e2) != 0u);
}

IceSeen iceSeen(float2 wp_2)
{
    IceSeen o_2 = (IceSeen)0;

    const float3 _e2 = fieldPost(2097156u, wp_2);
    float g_1 = length(_e2.yz);
    float gl = max(g_1, 0.1);
    o_2.sd = ((0.5 - _e2.x) / gl);
    o_2.share = _e2.x;
    o_2.rg = (gl / max(g_1, 0.0001));
    o_2.grad = (_e2.yz / (gl).xx);
    float _e24 = o_2.sd;
    float stepIn = clamp((_e24 + 1.1), 0.4, 3.2);
    float2 q = ((wp_2 + ((_e2.yz / (max(g_1, 0.08)).xx) * stepIn)) - (0.5).xx);
    int2 i_3 = naga_f2i32(floor(q));
    float2 t_4 = (q - floor(q));
    const float _e47 = gridPost(2097156u, i_3.x, i_3.y);
    const float _e53 = gridPost(2097156u, asint(asuint(i_3.x) + asuint(int(1))), i_3.y);
    const float _e61 = gridPost(2097156u, i_3.x, asint(asuint(i_3.y) + asuint(int(1))));
    const float _e69 = gridPost(2097156u, asint(asuint(i_3.x) + asuint(int(1))), asint(asuint(i_3.y) + asuint(int(1))));
    float behind = lerp(lerp(_e47, _e53, t_4.x), lerp(_e61, _e69, t_4.x), t_4.y);
    o_2.reach = smoothstep(0.55, 0.95, behind);
    IceSeen _e78 = o_2;
    const IceSeen iceseen = _e78;
    return iceseen;
}

float iceGrowth(float T)
{
    float _e7 = post.heat.x;
    float _e15 = post.heat.x;
    float probeFreeze = ((smoothstep(-0.08, -0.85, T) * smoothstep(1.5, 3.5, _e7)) * smoothstep(2.0, 5.0, (_e15 - T)));
    float _e24 = post.weather.z;
    return max((smoothstep(0.0, 0.3, _e24) * smoothstep(3.0, 0.5, T)), probeFreeze);
}

float smax1_(float a, float b, float k)
{
    float h_1 = clamp((0.5 + ((0.5 * (b - a)) / k)), 0.0, 1.0);
    return (lerp(a, b, h_1) + ((k * h_1) * (1.0 - h_1)));
}

float3 smaxG(float3 a_1, float3 b_1, float k_1)
{
    float h_2 = clamp((0.5 + ((0.5 * (b_1.x - a_1.x)) / k_1)), 0.0, 1.0);
    return float3((lerp(a_1.x, b_1.x, h_2) + ((k_1 * h_2) * (1.0 - h_2))), lerp(a_1.yz, b_1.yz, h_2));
}

float3 sminG(float3 a_2, float3 b_2, float k_2)
{
    float h_3 = clamp((0.5 + ((0.5 * (a_2.x - b_2.x)) / k_2)), 0.0, 1.0);
    return float3((lerp(a_2.x, b_2.x, h_3) - ((k_2 * h_3) * (1.0 - h_3))), lerp(a_2.yz, b_2.yz, h_3));
}

float2 iceJit(float2 c_2)
{
    const float _e4 = hash12_((c_2 + (31.0).xx));
    const float _e8 = hash12_((c_2 + (48.3).xx));
    return ((float2(_e4, _e8) * 0.64) + (0.18).xx);
}

float iceShare(float axPack)
{
    return min((frac(axPack) * 2.0), 1.0);
}

float2 iceAxis(float id, float axPack_1)
{
    float a_3 = ((id * 6.2831855) + (floor(axPack_1) * 1.0471976));
    return float2(cos(a_3), sin(a_3));
}

float4 iceBranch(float j_1, float u0_, float t, float S2_, float sv, float vs, float si, float F, float id_1, float envReach, float coalesce, float melt, float brTipK, float microLod)
{
    float brW = (float)0;
    float3 cand = (float3)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;

    float sideTag = ((vs < 0.0) ? 0.53 : 0.0);
    const float _e25 = hash12_(float2(j_1, ((si * 7.13) + (id_1 * 31.7))));
    const float _e35 = hash12_(float2((j_1 + 19.3), (((si * 11.7) + (id_1 * 43.1)) + sideTag)));
    float bh = lerp(_e35, _e25, 0.45);
    float maxL = ((bh < 0.1) ? 0.02 : ((((0.38 + (0.62 * bh)) * (0.68 + (0.3 * coalesce))) * F) * 1.1547));
    float blen = (min((envReach * (0.72 + (0.56 * bh))), maxL) * lerp(1.0, 0.52, melt));
    if ((blen < 0.014)) {
        return float4(-0.25, 0.0, 0.0, 0.0);
    }
    float bx = ((u0_ - (j_1 * S2_)) * 0.866025);
    float abx = abs(bx);
    float sbx = ((bx >= 0.0) ? 1.0 : -1.0);
    float rem = (blen - t);
    float remPos = max(rem, 0.0);
    brW = (((0.007 + (0.145 * min(remPos, 0.24))) + (0.024 * remPos)) + ((0.17 * coalesce) * coalesce));
    float _e98 = brW;
    brW = (_e98 * (0.84 + (0.16 * smoothstep(0.01, 0.06, t))));
    float dWall_du = (-(sbx) * 0.866025);
    float dWall_dv = ((sbx * 0.5) * sv);
    float dTip_dv = (-0.900666 * sv);
    float _e119 = brW;
    const float3 _e122 = sminG(float3((rem * 0.78), 0.0, dTip_dv), float3((_e119 - abx), dWall_du, dWall_dv), brTipK);
    cand = _e122;
    if ((microLod > 0.001)) {
        local_1 = (remPos > 0.03);
    } else {
        local_1 = false;
    }
    bool _e131 = local_1;
    if (_e131) {
        local_2 = (t > 0.035);
    } else {
        local_2 = false;
    }
    bool _e137 = local_2;
    if (_e137) {
        local_3 = (abx < 0.08);
    } else {
        local_3 = false;
    }
    bool _e143 = local_3;
    if (_e143) {
        float _e147 = cand.x;
        local_4 = (abs(_e147) < 0.055);
    } else {
        local_4 = false;
    }
    bool _e152 = local_4;
    if (_e152) {
        float t3_ = (abx * 1.1547);
        float s3Origin = (t - (0.57735 * abx));
        float k3_ = round((s3Origin / 0.048));
        const float _e170 = hash12_(float2(k3_, (((j_1 * 13.7) + (si * 3.1)) + (id_1 * 17.3))));
        float taper3_ = (smoothstep(0.03, 0.11, remPos) * smoothstep(0.035, 0.095, t));
        float len3_ = (min((remPos * 0.38), ((0.02 + (0.042 * _e170)) * microLod)) * taper3_);
        if ((len3_ > 0.007)) {
            local_5 = (_e170 > 0.24);
        } else {
            local_5 = false;
        }
        bool _e194 = local_5;
        if (_e194) {
            float bx3_ = ((s3Origin - (k3_ * 0.048)) * 0.866025);
            float rem3_ = (len3_ - t3_);
            float w3_ = (0.0055 + (0.17 * max(rem3_, 0.0)));
            float d3_ = min((rem3_ * 0.82), (w3_ - abs(bx3_)));
            float _e212 = cand.x;
            if ((d3_ > (_e212 - 0.016))) {
                float sb3_ = ((bx3_ >= 0.0) ? 1.0 : -1.0);
                float g3u = ((-(sb3_) * 0.866025) * ((-0.57735 * sbx) * 0.866025));
                float g3v = (-0.946854 * ((sbx * 0.5) * sv));
                float3 _e234 = cand;
                const float3 _e237 = smaxG(_e234, float3(d3_, g3u, g3v), 0.007);
                cand = _e237;
            }
        }
    }
    const float _e242 = sqr((bx / lerp(0.006, 0.014, coalesce)));
    float bs = (((exp(-(_e242)) * smoothstep(-0.003, 0.035, rem)) * smoothstep(0.015, 0.05, t)) * 0.65);
    float3 _e255 = cand;
    return float4(_e255, bs);
}

float4 iceFrond(float u, float vsIn, float si_1, float F_1, float id_2, float S2_1, float sd, float wD, float melt_1, float microLod_1, bool farMode)
{
    bool local_6 = (bool)0;
    float spine = (float)0;
    bool local_7 = (bool)0;
    float3 bestBr = (float3)0;
    float brSpine = (float)0;
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;

    const float _e16 = hash12_(float2(si_1, ((id_2 * 5.3) + 1.17)));
    const float _e22 = hash12_(float2(si_1, ((id_2 * 9.7) + 3.1)));
    float stemShift = (((_e22 - 0.5) * 0.28) * F_1);
    float vs_1 = (vsIn - stemShift);
    float av = abs(vs_1);
    float Ls = ((1.45 * lerp(1.0, 0.72, melt_1)) * ((_e16 < 0.11) ? 0.08 : (0.22 + ((0.78 * _e16) * _e16))));
    float z = ((Ls * wD) - sd);
    if (!((z < -0.14))) {
        local_6 = (av > (0.85 * F_1));
    } else {
        local_6 = true;
    }
    bool _e56 = local_6;
    if (_e56) {
        return float4(-0.25, 0.0, 0.0, 0.0);
    }
    float coalesce_1 = smoothstep(-0.3, 0.56, -(sd));
    float zPos = max(z, 0.0);
    float halfW = (((lerp(0.011, 0.034, melt_1) * sqrt((zPos + 0.001))) + (0.032 * zPos)) + ((0.24 * coalesce_1) * coalesce_1));
    float sv_1 = ((vs_1 >= 0.0) ? 1.0 : -1.0);
    const float3 _e99 = sminG(float3((z * 0.58), 0.0, 0.0), float3((halfW - av), 0.0, -(sv_1)), lerp(0.008, 0.062, melt_1));
    const float _e104 = sqr((vs_1 / lerp(0.008, 0.018, coalesce_1)));
    spine = ((exp(-(_e104)) * smoothstep(-0.005, 0.05, z)) * (1.0 - (0.78 * coalesce_1)));
    float brStart = (z - 0.03);
    if (!((brStart <= -0.06))) {
        local_7 = (av > (0.78 * F_1));
    } else {
        local_7 = true;
    }
    bool _e128 = local_7;
    if (_e128) {
        float _e129 = spine;
        return float4(_e99, _e129);
    }
    float t_5 = (av * 1.1547);
    float u0_1 = (u - (0.57735 * av));
    float bq = (u0_1 / S2_1);
    float jNear = round(bq);
    float brOff = (bq - jNear);
    float envReach_1 = (max(brStart, 0.0) * (0.68 + (0.42 * coalesce_1)));
    float fillet = lerp(0.012, 0.065, melt_1);
    float brTipK_1 = lerp(0.006, 0.044, melt_1);
    const float4 _e152 = iceBranch(jNear, u0_1, t_5, S2_1, sv_1, vs_1, si_1, F_1, id_2, envReach_1, coalesce_1, melt_1, brTipK_1, microLod_1);
    bestBr = _e152.xyz;
    brSpine = _e152.w;
    if (!(farMode)) {
        local_8 = (abs(brOff) > 0.24);
    } else {
        local_8 = false;
    }
    bool _e164 = local_8;
    if (_e164) {
        float _e168 = bestBr.x;
        local_9 = (_e168 < 0.045);
    } else {
        local_9 = false;
    }
    bool _e172 = local_9;
    if (_e172) {
        float jNext = (jNear + ((brOff > 0.0) ? 1.0 : -1.0));
        const float4 _e179 = iceBranch(jNext, u0_1, t_5, S2_1, sv_1, vs_1, si_1, F_1, id_2, envReach_1, coalesce_1, melt_1, brTipK_1, microLod_1);
        float3 _e180 = bestBr;
        const float3 _e185 = smaxG(_e180, _e179.xyz, lerp(0.008, 0.025, melt_1));
        bestBr = _e185;
        float _e186 = brSpine;
        brSpine = max(_e186, _e179.w);
    }
    float3 _e189 = bestBr;
    const float3 _e190 = smaxG(_e99, _e189, fillet);
    float _e191 = spine;
    float _e192 = brSpine;
    return float4(_e190, max(_e191, (_e192 * (1.0 - (0.78 * coalesce_1)))));
}

float4 iceDendrite(float u_1, float v_1, float id_3, float2 ax, float2 pp, float sd_1, float wD_1, float melt_2, float microLod_2, bool farMode_1)
{
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;

    const float _e12 = hash12_(float2(id_3, 7.0));
    float F_2 = (0.44 + (0.24 * _e12));
    const float _e19 = hash12_(float2(id_3, 5.0));
    float S2_2 = (0.09 + (0.04 * _e19));
    const float _e27 = hash12_(float2(id_3, 8.0));
    float fq = ((v_1 / F_2) + _e27);
    float siNear = round(fq);
    float off = (fq - siNear);
    const float4 _e32 = iceFrond(u_1, (off * F_2), siNear, F_2, id_3, S2_2, sd_1, wD_1, melt_2, microLod_2, farMode_1);
    if (farMode_1) {
        local_10 = (abs(off) < 0.26);
    } else {
        local_10 = false;
    }
    bool _e39 = local_10;
    if (_e39) {
        local_11 = (_e32.x > 0.03);
    } else {
        local_11 = false;
    }
    bool _e46 = local_11;
    if (_e46) {
        return float4(_e32.x, ((_e32.y * ax) + (_e32.z * pp)), _e32.w);
    }
    float siNext = (siNear + ((off > 0.0) ? 1.0 : -1.0));
    const float4 _e63 = iceFrond(u_1, ((fq - siNext) * F_2), siNext, F_2, id_3, S2_2, sd_1, wD_1, melt_2, microLod_2, farMode_1);
    const float3 _e69 = smaxG(_e32.xyz, _e63.xyz, lerp(0.016, 0.068, melt_2));
    float2 gw = ((_e69.y * ax) + (_e69.z * pp));
    return float4(_e69.x, gw, max(_e32.w, _e63.w));
}

float3 iceMicroBubble(float2 d, float r, float elong, float2 ax_1, float2 pp_1, float px, float2 L)
{
    bool local_12 = (bool)0;

    float lu = (dot(d, ax_1) / (1.0 + elong));
    float lv = dot(d, pp_1);
    float2 q_1 = float2(lu, lv);
    float l = length(q_1);
    float sd_3 = (l - r);
    float rw = max((0.09 * r), (0.65 * px));
    float fade = smoothstep((0.7 * px), (2.2 * px), r);
    if (!((fade <= 0.0))) {
        local_12 = (abs(sd_3) > ((3.5 * rw) + (0.4 * r)));
    } else {
        local_12 = true;
    }
    bool _e38 = local_12;
    if (_e38) {
        return (0.0).xxx;
    }
    const float2 _e48 = dirz((((lu * ax_1) / ((1.0 + elong)).xx) + (lv * pp_1)));
    float lit_ = dot(_e48, L);
    const float _e51 = sqr((sd_3 / rw));
    float rim = (exp(-(_e51)) * ((0.26 + (1.08 * smoothstep(-0.25, 0.85, lit_))) + (0.25 * smoothstep(0.25, 0.9, -(lit_)))));
    float glintD = length((q_1 - ((float2(dot(L, ax_1), dot(L, pp_1)) * r) * 0.42)));
    const float _e83 = sqr((glintD / max((0.16 * r), (0.7 * px))));
    float glint = (exp(-(_e83)) * 0.68);
    float ca = (0.08 * smoothstep(160.0, 500.0, (1.0 / max(px, 0.0001))));
    float3 col = float3((0.84 - (ca * lit_)), 0.92, (1.0 + (ca * lit_)));
    return ((col * ((0.11 * rim) + (0.08 * glint))) * fade);
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int naga_div(int lhs, int rhs) {
    return lhs / (((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs);
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

int naga_f2i32(float value) {
    return int(clamp(value, -2147483600.0, 2147483500.0));
}

float4 iceLook(float2 wp_3, IceSeen ic, float ppu, float grow, float melt_3)
{
    float dVal = -1000.0;
    float2 dGrad = (float2)0;
    float spine1_ = 0.0;
    float maxW = 0.0;
    bool hasDend = false;
    bool local_13 = (bool)0;
    int k_3 = int(0);
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    float d1_ = 1000000000.0;
    float d2_ = 1000000000.0;
    float2 ctr1_ = (0.0).xx;
    float2 ctr2_ = (0.0).xx;
    float2 cell1_ = (0.0).xx;
    float2 cell2_ = (0.0).xx;
    float id1_ = 0.0;
    int ky = int(-1);
    int kx = (int)0;
    float3 c_3 = (0.0).xxx;
    float microGrain = 0.5;
    float g2_ = 0.5;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;
    int kb = int(0);

    float _e6 = iceRes;
    float effPpu = (ppu * _e6);
    float px_1 = (1.0 / max(effPpu, 0.001));
    float sd_4 = ic.sd;
    float reach = ic.reach;
    float maxLead = (1.45 * lerp(1.0, 0.72, melt_3));
    if ((sd_4 > (((maxLead * reach) + 0.14) + (3.0 * px_1)))) {
        return (0.0).xxxx;
    }
    const float2 _e29 = tileN(2.0);
    float2 N = max(_e29, (3.0).xx);
    float2 _e35 = post.world;
    float2 Sv = (_e35 / N);
    float near = (1.18 * min(Sv.x, Sv.y));
    float2 c0_ = floor((wp_3 / Sv));
    dGrad = ic.grad;
    if ((sd_4 > -1.05)) {
        local_13 = (reach > 0.002);
    } else {
        local_13 = false;
    }
    bool _e61 = local_13;
    if (_e61) {
        bool farMode_2 = (effPpu < 42.0);
        float microLod_3 = (smoothstep(120.0, 340.0, effPpu) * (1.0 - melt_3));
        bool hasGrad = (dot(ic.grad, ic.grad) > 0.06);
        const float2 _e76 = dirz(ic.grad);
        uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
        bool loop_init_1 = true;
        while(true) {
            if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
            loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
            if (!loop_init_1) {
                int _e230 = k_3;
                k_3 = asint(asuint(_e230) + asuint(int(1)));
            }
            loop_init_1 = false;
            int _e79 = k_3;
            if ((_e79 < int(9))) {
            } else {
                break;
            }
            {
                int _e82 = k_3;
                int _e85 = k_3;
                int _e92 = k_3;
                int m = ((_e92 == int(0)) ? int(4) : asint(asuint(asint(asuint(_e82) - asuint(int(1)))) + asuint(((_e85 > int(4)) ? int(1) : int(0)))));
                float2 cu = (c0_ + float2(float(asint(asuint(naga_mod(m, int(3))) - asuint(int(1)))), float(asint(asuint(naga_div(m, int(3))) - asuint(int(1))))));
                const float2 _e109 = wrapL(cu, N);
                float axPack_2 = asfloat(heatField.Load((2621448u + naga_f2u32(((_e109.y * N.x) + _e109.x)))*4));
                const float _e121 = iceShare(axPack_2);
                if ((_e121 <= 0.02)) {
                    continue;
                }
                const float2 _e124 = iceJit(_e109);
                float2 ctr = ((cu + _e124) * Sv);
                float2 d_1 = (wp_3 - ctr);
                float dl2_ = dot(d_1, d_1);
                if ((dl2_ >= (near * near))) {
                    continue;
                }
                float radEnv = smoothstep((0.99 * near), (0.68 * near), sqrt(dl2_));
                float wD_2 = ((smoothstep(0.02, 0.42, _e121) * reach) * radEnv);
                if ((((maxLead * wD_2) - sd_4) < -0.09)) {
                    continue;
                }
                const float _e149 = hash12_((_e109 + (0.37).xx));
                const float2 _e150 = iceAxis(_e149, axPack_2);
                float2 pp_2 = float2(-(_e150.y), _e150.x);
                float alignW = (hasGrad ? smoothstep(0.38, 0.72, abs(dot(_e150, _e76))) : 1.0);
                float wDa = (wD_2 * alignW);
                float maxHi = ((maxLead * wDa) - sd_4);
                if ((maxHi < -0.09)) {
                    continue;
                }
                float gW = smoothstep(0.0, 0.24, wDa);
                float _e170 = maxW;
                maxW = max(_e170, gW);
                bool _e172 = hasDend;
                if (_e172) {
                    float _e175 = dVal;
                    local_14 = (maxHi < (_e175 - 0.06));
                } else {
                    local_14 = false;
                }
                bool _e180 = local_14;
                if (_e180) {
                    local_15 = (sd_4 > 0.05);
                } else {
                    local_15 = false;
                }
                bool _e186 = local_15;
                if (_e186) {
                    continue;
                }
                const float4 _e189 = iceDendrite(dot(d_1, _e150), dot(d_1, pp_2), _e149, _e150, pp_2, sd_4, wDa, melt_3, microLod_3, farMode_2);
                float hi = lerp((-(sd_4) - 0.68), _e189.x, gW);
                float2 ghi = lerp(ic.grad, _e189.yz, gW);
                float spI = (_e189.w * gW);
                bool _e200 = hasDend;
                if (!(_e200)) {
                    dVal = hi;
                    dGrad = ghi;
                    spine1_ = spI;
                    hasDend = true;
                } else {
                    float _e203 = dVal;
                    if ((hi > (_e203 - 0.036))) {
                        float _e208 = dVal;
                        float bh_1 = clamp((0.5 + ((0.5 * (hi - _e208)) / 0.022)), 0.0, 1.0);
                        float _e218 = dVal;
                        dVal = (lerp(_e218, hi, bh_1) + ((0.022 * bh_1) * (1.0 - bh_1)));
                        float2 _e225 = dGrad;
                        dGrad = lerp(_e225, ghi, bh_1);
                        float _e227 = spine1_;
                        spine1_ = lerp(_e227, spI, bh_1);
                    }
                }
            }
        }
    }
    float _e232 = maxW;
    float coreW = (_e232 * reach);
    const float _e238 = vnoiseT(wp_3, 1.6, float2(3.1, 7.9));
    float corePert = ((coreW > 0.001) ? ((((_e238 - 0.5) * 0.22) * (1.0 - (0.55 * melt_3))) * coreW) : 0.0);
    float3 core = float3(((-(sd_4) - (lerp(0.62, 0.14, melt_3) * coreW)) + corePert), ic.grad);
    float _e262 = dVal;
    float2 _e263 = dGrad;
    const float3 _e268 = smaxG(float3(_e262, _e263), core, lerp(0.08, 0.16, melt_3));
    bool _e269 = hasDend;
    float3 mergedH = (_e269 ? _e268 : core);
    float ed = (mergedH.x / max(length(mergedH.yz), (0.35 / max(ic.rg, 1.0))));
    if ((ed < (-0.04 - (3.0 * px_1)))) {
        return (0.0).xxxx;
    }
    float iceCov = smoothstep((-0.65 * px_1), (0.65 * px_1), ed);
    const float2 _e294 = dirz(mergedH.yz);
    float oblique = dot(-(_e294), LAMP_L);
    float solidDepth = (max(-(sd_4), 0.0) + (max(ed, 0.0) * 0.25));
    float fresh = (1.0 - smoothstep(0.24, (lerp(1.05, 1.5, grow) * (1.0 - (0.28 * melt_3))), solidDepth));
    const float _e321 = vnoiseT(wp_3, 0.55, (0.0).xx);
    const float _e326 = vnoiseT(wp_3, 0.55, float2(5.3, 2.1));
    float2 wpW = (wp_3 + (((float2(_e321, _e326) - (0.5).xx) * 0.14) * 2.0));
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            int _e399 = ky;
            ky = asint(asuint(_e399) + asuint(int(1)));
        }
        loop_init_2 = false;
        int _e357 = ky;
        if ((_e357 <= int(1))) {
        } else {
            break;
        }
        {
            kx = int(-1);
            uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
            bool loop_init_3 = true;
            while(true) {
                if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
                loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
                if (!loop_init_3) {
                    int _e396 = kx;
                    kx = asint(asuint(_e396) + asuint(int(1)));
                }
                loop_init_3 = false;
                int _e362 = kx;
                if ((_e362 <= int(1))) {
                } else {
                    break;
                }
                {
                    int _e365 = kx;
                    int _e367 = ky;
                    float2 cu_1 = (c0_ + float2(float(_e365), float(_e367)));
                    const float2 _e371 = wrapL(cu_1, N);
                    const float2 _e372 = iceJit(_e371);
                    float2 ctr_1 = ((cu_1 + _e372) * Sv);
                    float2 dW = (wpW - ctr_1);
                    const float _e379 = hash12_((_e371 + (0.37).xx));
                    float dm = (dot(dW, dW) - ((frac((_e379 * 17.31)) - 0.5) * 1.04));
                    float _e388 = d1_;
                    if ((dm < _e388)) {
                        float _e390 = d1_;
                        d2_ = _e390;
                        float2 _e391 = ctr1_;
                        ctr2_ = _e391;
                        float2 _e392 = cell1_;
                        cell2_ = _e392;
                        d1_ = dm;
                        ctr1_ = ctr_1;
                        cell1_ = _e371;
                        id1_ = _e379;
                    } else {
                        float _e393 = d2_;
                        if ((dm < _e393)) {
                            d2_ = dm;
                            ctr2_ = ctr_1;
                            cell2_ = _e371;
                        }
                    }
                }
            }
        }
    }
    float _e404 = cell1_.y;
    float _e408 = cell1_.x;
    float axPack1_ = asfloat(heatField.Load((2621448u + naga_f2u32(((_e404 * N.x) + _e408)))*4));
    float _e417 = cell2_.y;
    float _e421 = cell2_.x;
    float axPack2_ = asfloat(heatField.Load((2621448u + naga_f2u32(((_e417 * N.x) + _e421)))*4));
    const float _e427 = iceShare(axPack1_);
    const float _e428 = iceShare(axPack2_);
    float _e429 = id1_;
    const float2 _e430 = iceAxis(_e429, axPack1_);
    float2 pp1_ = float2(-(_e430.y), _e430.x);
    float2 _e438 = ctr1_;
    float2 dCtr = (wp_3 - _e438);
    float bodyMask = (iceCov * smoothstep(-0.004, 0.035, ed));
    float2 _e444 = ctr2_;
    float2 _e445 = ctr1_;
    float2 deltaC = (_e444 - _e445);
    float deltaLen = max(length(deltaC), 0.0001);
    float _e450 = d2_;
    float _e451 = d1_;
    float seamDist = (max((_e450 - _e451), 0.0) / (2.0 * deltaLen));
    float seamLit = dot((deltaC / (deltaLen).xx), LAMP_L);
    float bothSolid = ((smoothstep(0.18, 0.65, -(sd_4)) * smoothstep(0.25, 0.65, min(_e427, _e428))) * iceCov);
    if ((bodyMask > 0.001)) {
        float grainW = (0.35 + (0.65 * smoothstep(3.0, 14.0, (2.0 * ppu))));
        float _e483 = id1_;
        const float _e486 = hash12_(float2(_e483, 11.0));
        float _e487 = id1_;
        const float _e490 = hash12_(float2(_e487, 12.0));
        float2 grainTilt = (float2(_e486, _e490) - (0.5).xx);
        float _e501 = id1_;
        const float _e504 = hash12_(float2(_e501, 14.0));
        float tiltLit = clamp(((0.45 + (1.55 * dot(grainTilt, LAMP_L))) + (0.35 * (_e504 - 0.5))), 0.14, 1.75);
        float facetGrad = clamp((1.0 + (dot((dCtr / (2.0).xx), grainTilt) * 0.55)), 0.65, 1.4);
        float grainShade = lerp(0.88, clamp(lerp(0.86, (tiltLit * facetGrad), 0.34), 0.68, 1.24), grainW);
        float _e533 = id1_;
        const float _e536 = hash12_(float2(_e533, 15.7));
        float coolShift = ((_e536 - 0.5) * 0.14);
        float3 glassTint = float3((0.0026 + (coolShift * 0.0008)), 0.0038, (0.0056 - (coolShift * 0.001)));
        float3 _e551 = c_3;
        c_3 = (_e551 + ((((glassTint * grainShade) * (0.86 + (0.28 * _e321))) * bodyMask) * lerp(1.0, 0.45, fresh)));
        float2 wpH = (wp_3 + (float2((_e326 - 0.5), (0.5 - _e321)) * 0.48));
        const float _e576 = fbm3T(wpH, 0.24, float2(11.3, 4.7));
        float2 wpWisp = (wpH + (float2((_e576 - 0.5), (_e321 - 0.5)) * 0.34));
        const float _e589 = vnoiseT(wpWisp, 0.85, float2(23.1, 14.9));
        const float _e594 = vnoiseT(wpWisp, 1.85, float2(41.7, 9.3));
        float wispB = lerp(0.5, _e594, smoothstep(8.0, 32.0, effPpu));
        float fineLod = smoothstep(22.0, 95.0, effPpu);
        if ((fineLod > 0.001)) {
            const float _e611 = vnoiseT(wpWisp, 3.8, float2(17.9, 53.2));
            float g2Lod = smoothstep(70.0, 210.0, effPpu);
            if ((g2Lod > 0.001)) {
                const float _e623 = vnoiseT(wpWisp, 9.5, float2(63.4, 7.1));
                g2_ = _e623;
            }
            float _e626 = g2_;
            microGrain = lerp(0.5, ((_e611 * 0.62) + (lerp(0.5, _e626, g2Lod) * 0.38)), fineLod);
        }
        float _e642 = microGrain;
        const float _e649 = sqr(smoothstep(0.24, 0.84, ((((_e576 * 0.42) + (_e589 * 0.26)) + (wispB * 0.18)) + (_e642 * 0.14))));
        float _e652 = microGrain;
        float fineTex = (0.58 + (0.84 * smoothstep(0.26, 0.8, ((wispB * 0.55) + (_e652 * 0.45)))));
        float _e663 = id1_;
        const float _e666 = hash12_(float2(_e663, 18.3));
        float grainCloud = lerp(1.0, (0.92 + (0.16 * _e666)), grainW);
        float seamFrost = (((exp((-(seamDist) / 0.15)) * bothSolid) * 0.15) * (0.3 + ((0.95 * _e589) * fineTex)));
        float hazeEnv = ((bodyMask * lerp(0.14, 1.0, smoothstep(-0.08, 0.72, -(sd_4)))) * lerp(1.0, 0.78, melt_3));
        float hazeDens = ((((0.18 + (((1.02 * _e649) + (0.4 * smoothstep(0.32, 0.84, _e589))) * fineTex)) * grainCloud) * lerp(0.92, grainShade, 0.45)) + seamFrost);
        float3 hazeCol = float3((0.0094 + (coolShift * 0.0012)), 0.0126, (0.0168 - (coolShift * 0.0014)));
        float3 _e725 = c_3;
        c_3 = (_e725 + ((hazeCol * hazeDens) * hazeEnv));
    }
    bool _e729 = hasDend;
    if (_e729) {
        local_16 = (fresh > 0.01);
    } else {
        local_16 = false;
    }
    bool _e735 = local_16;
    if (_e735) {
        local_17 = (iceCov > 0.001);
    } else {
        local_17 = false;
    }
    bool _e741 = local_17;
    if (_e741) {
        float bladeLod = smoothstep(1.0, 4.5, (0.13 * effPpu));
        float edgeProx = exp((-(max(ed, 0.0)) / max(0.02, (2.8 * px_1))));
        float bevelSheen = (((smoothstep(-0.05, 0.9, oblique) * edgeProx) * 0.016) * bladeLod);
        float _e763 = spine1_;
        float midrib = (((_e763 * (0.42 + (0.68 * smoothstep(-0.3, 0.85, oblique)))) * 0.023) * bladeLod);
        float farLace = ((0.014 * (1.0 - bladeLod)) * exp((-(max(ed, 0.0)) / 0.18)));
        float3 _e786 = c_3;
        c_3 = (_e786 + ((((float3(0.76, 0.89, 1.0) * (bevelSheen + farLace)) + (float3(0.84, 0.94, 1.0) * midrib)) * iceCov) * fresh));
    }
    if ((bothSolid > 0.001)) {
        local_18 = (seamDist < (0.06 + (3.0 * px_1)));
    } else {
        local_18 = false;
    }
    bool _e812 = local_18;
    if (_e812) {
        float sw = max(0.0022, (0.68 * px_1));
        float sEnergy = min(1.0, ((0.008 / sw) + 0.3));
        float meltWiden = ((melt_3 * smoothstep(-1.5, -0.05, sd_4)) * 0.018);
        const float _e832 = sqr((abs((seamDist - meltWiden)) / sw));
        float seamCore = (exp(-(_e832)) * sEnergy);
        float bw = max(0.009, (1.35 * px_1));
        const float _e844 = sqr(((seamDist - (0.8 * sw)) / bw));
        float seamBevel = (exp(-(_e844)) * min(1.0, ((0.015 / bw) + 0.18)));
        const float _e858 = vnoiseT(wp_3, 3.6, float2(1.7, 8.3));
        float seamMod = (0.5 + (0.8 * _e858));
        float seamBright = (((((0.038 * seamCore) * (0.42 + (0.88 * smoothstep(-0.3, 0.8, seamLit)))) + ((0.014 * seamBevel) * max(seamLit, 0.0))) * bothSolid) * seamMod);
        float3 _e881 = c_3;
        c_3 = (_e881 * (1.0 - (((0.55 * seamBevel) * bothSolid) * max(-(seamLit), 0.0))));
        const float _e898 = sqr(((seamDist - (meltWiden * 1.45)) / (1.2 * sw)));
        float premeltRim = ((meltWiden > 0.003) ? (((((exp(-(_e898)) * sEnergy) * 0.015) * bothSolid) * seamMod) * smoothstep(0.1, 0.55, melt_3)) : 0.0);
        float3 _e914 = c_3;
        c_3 = (_e914 + (float3(0.76, 0.88, 1.0) * (seamBright + premeltRim)));
    }
    float stepLod = smoothstep(75.0, 220.0, effPpu);
    if ((stepLod > 0.001)) {
        local_19 = (bodyMask > 0.001);
    } else {
        local_19 = false;
    }
    bool _e932 = local_19;
    if (_e932) {
        float _e933 = id1_;
        const float _e936 = hash12_(float2(_e933, 13.3));
        float stepShow = smoothstep(0.42, 0.82, _e936);
        if ((stepShow > 0.001)) {
            float pAxis = ((0.5 * dot(dCtr, _e430)) + (0.866025 * dot(dCtr, pp1_)));
            float _e949 = id1_;
            const float _e952 = hash12_(float2(_e949, 16.1));
            float sp = (0.075 + (0.055 * _e952));
            float _e958 = id1_;
            float ph = ((pAxis / sp) + (_e958 * 9.0));
            float si_2 = floor(ph);
            float stW = max(0.025, ((0.72 * px_1) / sp));
            const float _e973 = sqr((abs(((ph - si_2) - 0.5)) / stW));
            float _e981 = id1_;
            const float _e987 = hash12_(float2(si_2, ((_e981 * 23.0) + 4.0)));
            float stLine = ((exp(-(_e973)) * min(1.0, (0.04 / stW))) * smoothstep(0.38, 0.9, _e987));
            float3 _e992 = c_3;
            c_3 = (_e992 + ((((((float3(0.0085, 0.0108, 0.0142) * stLine) * stepShow) * stepLod) * bodyMask) * smoothstep(0.01, 0.06, seamDist)) * (0.5 + (0.5 * fresh))));
        }
        float speckLod = smoothstep(150.0, 380.0, effPpu);
        if ((speckLod > 0.001)) {
            const float2 _e1017 = tileN(0.1);
            float2 _e1020 = post.world;
            float2 sSp = (_e1020 / _e1017);
            float2 sP = (wp_3 / sSp);
            float2 sC = floor(sP);
            const float2 _e1024 = wrapL(sC, _e1017);
            const float _e1028 = hash12_((_e1024 + (91.7).xx));
            const float _e1031 = sqr((seamDist / 0.045));
            float thr = (0.87 - ((0.28 * exp(-(_e1031))) * bothSolid));
            if ((_e1028 > thr)) {
                const float _e1043 = hash12_((_e1024 + (14.3).xx));
                const float _e1047 = hash12_((_e1024 + (52.1).xx));
                float2 sOff = ((float2(_e1043, _e1047) * 0.6) + (0.2).xx);
                float sd2_ = length((((sP - sC) - sOff) * sSp));
                const float _e1061 = hash12_((_e1024 + (71.9).xx));
                float sr = max((0.0022 + (0.0045 * _e1061)), (0.68 * px_1));
                float br = pow(max(((_e1028 - thr) / (1.0 - thr)), 0.0), 2.5);
                float3 _e1077 = c_3;
                const float _e1083 = sqr((sd2_ / sr));
                c_3 = (_e1077 + ((((float3(0.062, 0.075, 0.092) * exp(-(_e1083))) * br) * speckLod) * bodyMask));
            }
        }
    }
    float ew = max(0.0018, (0.8 * px_1));
    if ((abs(ed) < ((6.0 * ew) + 0.012))) {
        float eEnergy = min(1.0, ((0.008 / ew) + 0.42));
        const float _e1111 = sqr(((ed - (0.2 * ew)) / ew));
        float edgeCore = (exp(-(_e1111)) * eEnergy);
        const float _e1121 = sqr(((ed - (1.4 * ew)) / (2.0 * ew)));
        float innerHalo = (((exp(-(_e1121)) * 0.22) * eEnergy) * smoothstep((-0.2 * ew), (0.4 * ew), ed));
        float rimLit = (0.34 + (0.96 * smoothstep(-0.35, 0.85, oblique)));
        const float _e1144 = vnoiseT(wp_3, 4.2, float2(7.3, 3.1));
        float rimVar = (0.78 + (0.44 * _e1144));
        float prism = (smoothstep(140.0, 480.0, effPpu) * 0.2);
        const float _e1158 = sqr(((ed + (0.65 * ew)) / ew));
        float outerC = ((exp(-(_e1158)) * eEnergy) * prism);
        const float _e1167 = sqr(((ed - (0.95 * ew)) / ew));
        float innerC = ((exp(-(_e1167)) * eEnergy) * prism);
        float3 rimCol = (((float3(0.84, 0.93, 1.0) * (edgeCore + innerHalo)) + (float3(0.2, 0.68, 1.0) * outerC)) + (float3(1.0, 0.86, 0.68) * innerC));
        float3 _e1190 = c_3;
        c_3 = (_e1190 + ((((rimCol * lerp(0.082, 0.148, fresh)) * lerp(1.0, 0.7, melt_3)) * rimLit) * rimVar));
    }
    float bubLod = smoothstep(45.0, 140.0, effPpu);
    if ((bubLod > 0.001)) {
        local_20 = (bothSolid > 0.05);
    } else {
        local_20 = false;
    }
    bool _e1212 = local_20;
    if (_e1212) {
        float _e1215 = id1_;
        const float _e1218 = hash12_(float2(_e1215, 21.0));
        local_21 = (_e1218 < 0.56);
    } else {
        local_21 = false;
    }
    bool _e1222 = local_21;
    if (_e1222) {
        float _e1223 = id1_;
        const float _e1226 = hash12_(float2(_e1223, 22.0));
        float _e1227 = id1_;
        const float _e1230 = hash12_(float2(_e1227, 23.0));
        float2 bOff = (((float2(_e1226, _e1230) - (0.5).xx) * 0.42) * 2.0);
        float2 d0_ = (dCtr - bOff);
        float _e1240 = id1_;
        const float _e1243 = hash12_(float2(_e1240, 24.0));
        const float _e1244 = sqr(_e1243);
        float br_1 = (0.013 + (0.024 * _e1244));
        float _e1249 = id1_;
        const float _e1252 = hash12_(float2(_e1249, 25.0));
        int nBub = asint(asuint(int(2)) + asuint(naga_f2i32((3.5 * _e1252))));
        float _e1258 = id1_;
        const float _e1261 = hash12_(float2(_e1258, 29.0));
        float stepB = (br_1 * (2.5 + (1.4 * _e1261)));
        uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
        bool loop_init_4 = true;
        while(true) {
            if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
            loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
            if (!loop_init_4) {
                int _e1333 = kb;
                kb = asint(asuint(_e1333) + asuint(int(1)));
            }
            loop_init_4 = false;
            int _e1269 = kb;
            if ((_e1269 < nBub)) {
            } else {
                break;
            }
            {
                float _e1271 = id1_;
                int _e1272 = kb;
                const float _e1277 = hash12_(float2(_e1271, (26.0 + float(_e1272))));
                int _e1278 = kb;
                float rk = ((br_1 * (1.0 - (0.16 * float(_e1278)))) * (0.75 + (0.45 * _e1277)));
                float _e1290 = id1_;
                int _e1291 = kb;
                const float _e1296 = hash12_(float2(_e1290, (35.0 + float(_e1291))));
                float jitterLat = (((_e1296 - 0.5) * br_1) * 1.4);
                int _e1302 = kb;
                float2 db = ((d0_ - (_e430 * (float(_e1302) * stepB))) - (pp1_ * jitterLat));
                float elong_1 = ((_e1277 > 0.45) ? (0.35 + (0.65 * _e1277)) : 0.0);
                const float _e1324 = sqr(((rk * (2.0 + elong_1)) + (3.0 * px_1)));
                if ((dot(db, db) < _e1324)) {
                    float3 _e1326 = c_3;
                    const float3 _e1328 = iceMicroBubble(db, rk, elong_1, _e430, pp1_, px_1, LAMP_L);
                    c_3 = (_e1326 + ((_e1328 * bubLod) * bothSolid));
                }
            }
        }
    }
    float3 _e1335 = c_3;
    return float4(max(_e1335, (0.0).xxx), iceCov);
}

float3 frazil(float2 wp_4, float coldWater, float sd_2, float2 grad, float ppu_1)
{
    bool local_22 = (bool)0;
    float H = (float)0;
    float plateH = (float)0;
    float innerDetail = 0.0;
    bool local_23 = (bool)0;
    float armH = (float)0;
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;

    float _e6 = iceRes;
    float effPpu_1 = (ppu_1 * _e6);
    if ((effPpu_1 < 14.0)) {
        return (0.0).xxx;
    }
    float px_2 = (1.0 / max(effPpu_1, 0.001));
    const float2 _e17 = tileN(2.4);
    float2 _e20 = post.world;
    float2 sp_1 = (_e20 / _e17);
    float2 cu_2 = floor((wp_4 / sp_1));
    const float2 _e24 = wrapL(cu_2, _e17);
    const float _e28 = hash12_((_e24 + (0.5).xx));
    if ((_e28 > 0.66)) {
        return (0.0).xxx;
    }
    const float _e36 = hash12_((_e24 + (38.0).xx));
    const float _e40 = hash12_((_e24 + (55.3).xx));
    float2 jit = ((float2(_e36, _e40) * 0.5) + (0.25).xx);
    float2 ctr_2 = ((cu_2 + jit) * sp_1);
    const float _e52 = hash12_((_e24 + (4.0).xx));
    float maxR = (0.09 + ((0.18 * _e52) * _e52));
    float2 d_2 = (wp_4 - ctr_2);
    float r2_ = dot(d_2, d_2);
    float maxBound = ((maxR * 1.1) + (3.0 * px_2));
    if ((r2_ > (maxBound * maxBound))) {
        return (0.0).xxx;
    }
    float amt = (coldWater * smoothstep(1.15, 2.25, (sd_2 + dot(d_2, grad))));
    if ((_e28 > (0.14 + (0.52 * amt)))) {
        return (0.0).xxx;
    }
    float R = (maxR * smoothstep((_e28 * 0.72), ((_e28 * 0.72) + 0.34), amt));
    float bound = ((R * 1.1) + (3.0 * px_2));
    if (!((r2_ > (bound * bound)))) {
        local_22 = (R < 0.032);
    } else {
        local_22 = true;
    }
    bool _e103 = local_22;
    if (_e103) {
        return (0.0).xxx;
    }
    float lod = smoothstep(1.1, 3.6, (effPpu_1 * R));
    if ((lod <= 0.001)) {
        return (0.0).xxx;
    }
    float r_1 = sqrt(r2_);
    const float _e118 = hash12_((_e24 + (6.0).xx));
    float ang0_ = (_e118 * 1.0471976);
    float ca_1 = cos(ang0_);
    float sa = sin(ang0_);
    float2 q0_ = float2(((d_2.x * ca_1) + (d_2.y * sa)), ((-(d_2.x) * sa) + (d_2.y * ca_1)));
    const float _e137 = atan2z(q0_.y, q0_.x);
    float ar = (_e137 - (round((_e137 / 1.0471976)) * 1.0471976));
    float s = (r_1 * cos(ar));
    float p_4 = abs((r_1 * sin(ar)));
    float hexD = ((s * 0.8660254) + (p_4 * 0.5));
    const float _e157 = hash12_((_e24 + (17.7).xx));
    H = ((R * 0.8660254) - hexD);
    float _e162 = H;
    plateH = _e162;
    if ((_e157 >= 0.46)) {
        local_23 = (R > 0.105);
    } else {
        local_23 = false;
    }
    bool _e173 = local_23;
    if (_e173) {
        float dev = smoothstep(0.105, 0.2, R);
        float tip = (((R - s) * 0.5) - (p_4 * 0.8660254));
        if ((_e157 < 0.76)) {
            float coreR = (R * lerp(1.0, 0.62, dev));
            plateH = ((coreR * 0.8660254) - hexD);
            float _e192 = plateH;
            const float _e201 = smax1_(_e192, min(tip, ((R * lerp(0.45, 0.22, dev)) - p_4)), (0.015 * R));
            H = _e201;
            const float _e207 = sqr((p_4 / max(0.002, (0.75 * px_2))));
            float _e210 = H;
            innerDetail = (((exp(-(_e207)) * smoothstep(0.0, 0.008, _e210)) * 0.2) * dev);
        } else {
            float coreR_1 = (R * lerp(1.0, 0.26, dev));
            plateH = ((coreR_1 * 0.8660254) - hexD);
            float wArm = (R * lerp(0.085, 0.025, clamp((s / max(R, 0.001)), 0.0, 1.0)));
            armH = min(tip, (wArm - p_4));
            if ((dev > 0.15)) {
                local_24 = (s > (coreR_1 * 0.55));
            } else {
                local_24 = false;
            }
            bool _e246 = local_24;
            if (_e246) {
                local_25 = (s < R);
            } else {
                local_25 = false;
            }
            bool _e251 = local_25;
            if (_e251) {
                float u0_2 = (s - (0.5773503 * p_4));
                float t_6 = (p_4 * 1.1547005);
                float sp2_ = max(0.032, (0.24 * R));
                float j_2 = round((u0_2 / sp2_));
                if ((j_2 >= 1.0)) {
                    local_26 = ((j_2 * sp2_) < (R * 0.82));
                } else {
                    local_26 = false;
                }
                bool _e272 = local_26;
                if (_e272) {
                    const float _e287 = hash12_(float2(j_2, ((_e24.x * 3.1) + (_e24.y * 7.3))));
                    float bl = (max(0.0, ((R - (j_2 * sp2_)) * 0.46)) * (0.65 + (0.35 * _e287)));
                    float bx_1 = (abs((u0_2 - (j_2 * sp2_))) * 0.8660254);
                    float _e298 = armH;
                    const float _e311 = smax1_(_e298, min((((bl - t_6) * 0.5) - (bx_1 * 0.8660254)), ((wArm * 0.78) - bx_1)), (0.008 * R));
                    armH = _e311;
                }
            }
            float _e312 = plateH;
            float _e313 = armH;
            const float _e316 = smax1_(_e312, _e313, (0.012 * R));
            H = _e316;
            const float _e322 = sqr((p_4 / max(0.0018, (0.72 * px_2))));
            float _e325 = armH;
            innerDetail = (((exp(-(_e322)) * smoothstep(0.0, 0.006, _e325)) * 0.22) * dev);
        }
    }
    float ew_1 = max(0.0018, (0.78 * px_2));
    float eEnergy_1 = min(1.0, ((0.0075 / ew_1) + 0.38));
    float _e347 = H;
    float inside = smoothstep((-0.7 * px_2), (0.7 * px_2), _e347);
    float _e349 = H;
    const float _e351 = sqr((_e349 / ew_1));
    float rim_1 = (exp(-(_e351)) * eEnergy_1);
    float _e355 = plateH;
    const float _e366 = sqr(((_e355 - ((0.34 * R) * 0.8660254)) / max(0.002, (0.78 * px_2))));
    float _e372 = plateH;
    float terrace = ((((exp(-(_e366)) * eEnergy_1) * 0.16) * step(0.0, _e372)) * smoothstep(0.08, 0.15, R));
    const float2 _e380 = dirz(d_2);
    float lit_1 = (0.36 + (0.92 * smoothstep(-0.35, 0.85, dot(_e380, LAMP_L))));
    float prism_1 = (smoothstep(140.0, 480.0, effPpu_1) * 0.15);
    float _e395 = H;
    const float _e400 = sqr(((_e395 + (0.65 * ew_1)) / ew_1));
    float outerC_1 = ((exp(-(_e400)) * eEnergy_1) * prism_1);
    float _e405 = H;
    const float _e410 = sqr(((_e405 - (0.95 * ew_1)) / ew_1));
    float innerC_1 = ((exp(-(_e410)) * eEnergy_1) * prism_1);
    float3 body = ((float3(0.0024, 0.0039, 0.006) * inside) * (0.55 + (0.65 * lit_1)));
    float _e430 = innerDetail;
    float3 edgeCol = (((((float3(0.8, 0.91, 1.0) * ((rim_1 + terrace) + _e430)) + (float3(0.2, 0.68, 1.0) * outerC_1)) + (float3(1.0, 0.86, 0.68) * innerC_1)) * 0.066) * lit_1);
    return (((body + edgeCol) * lod) * smoothstep(0.032, 0.072, R));
}

float3 iceOver(float2 wp_5, IceSeen ic_1, float ppu_2)
{
    bool local_27 = (bool)0;
    float4 res = (0.0).xxxx;
    float3 c_4 = (float3)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;

    const float3 _e3 = waterAt(wp_5);
    float T_1 = _e3.x;
    const float3 _e14 = waterAt((wp_5 + (ic_1.grad * clamp((ic_1.sd + 0.55), 0.0, 1.8))));
    if ((ic_1.sd > -0.55)) {
        local_27 = (ic_1.sd < 2.2);
    } else {
        local_27 = false;
    }
    bool _e25 = local_27;
    float Tice = (_e25 ? _e14.x : T_1);
    const float _e27 = iceGrowth(Tice);
    float _e34 = post.heat.x;
    float melt_4 = clamp(((smoothstep(0.04, 0.45, Tice) + (smoothstep(0.62, 1.45, _e34) * 0.85)) * (1.0 - _e27)), 0.0, 1.0);
    if ((ic_1.sd < ((1.45 * ic_1.reach) + 0.3))) {
        const float4 _e57 = iceLook(wp_5, ic_1, ppu_2, _e27, melt_4);
        res = _e57;
    }
    float4 _e58 = res;
    c_4 = _e58.xyz;
    float _e62 = res.w;
    float openWater = (1.0 - _e62);
    float coldWater_1 = (smoothstep(1.15, -0.15, T_1) * (1.0 - (0.85 * melt_4)));
    if ((openWater > 0.01)) {
        local_28 = (coldWater_1 > 0.02);
    } else {
        local_28 = false;
    }
    bool _e80 = local_28;
    if (_e80) {
        local_29 = (ic_1.sd > 0.65);
    } else {
        local_29 = false;
    }
    bool _e87 = local_29;
    if (_e87) {
        float3 _e88 = c_4;
        const float3 _e91 = frazil(wp_5, coldWater_1, ic_1.sd, ic_1.grad, ppu_2);
        c_4 = (_e88 + (_e91 * openWater));
    }
    float3 _e94 = c_4;
    return _e94;
}

float4 fsIce(FragmentInput_fsIce fragmentinput_fsice) : SV_Target0
{
    CompVO i = { float4(fragmentinput_fsice.pos.xyz, 1.0 / fragmentinput_fsice.pos.w), fragmentinput_fsice.uv };
    float3 c = (0.0).xxx;

    float2 _e3 = post.cam;
    float2 _e7 = post.res;
    float2 _e11 = post.res;
    float _e17 = post.ppu;
    float2 wpIn = (_e3 + (((i.uv * _e7) - (_e11 * 0.5)) / (_e17).xx));
    float2 _e23 = post.world;
    float2 _e26 = post.world;
    float2 wp_6 = (wpIn - (_e23 * floor((wpIn / _e26))));
    float _e44 = post.res.x;
    float _e51 = post.res.y;
    iceRes = (round(((64.0 * (i.pos.x + i.pos.y)) / ((i.uv.x * _e44) + (i.uv.y * _e51)))) / 64.0);
    const bool _e61 = iceShownAny();
    if (_e61) {
        const IceSeen _e62 = iceSeen(wp_6);
        float _e65 = post.ppu;
        const float3 _e66 = iceOver(wp_6, _e62, _e65);
        c = _e66;
    }
    float3 _e67 = c;
    return float4(_e67, 1.0);
}
