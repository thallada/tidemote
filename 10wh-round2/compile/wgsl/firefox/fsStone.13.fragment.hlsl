struct SO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    nointerpolation float3 col : LOC1;
    nointerpolation float2 seed : LOC2;
    nointerpolation uint flags : LOC3;
    nointerpolation float px : LOC4;
    nointerpolation float fuel : LOC5;
};

struct StoneOut {
    float4 col : SV_Target0;
    float4 surf : SV_Target1;
};

struct Poly {
    float sd;
    float sd2_;
    float2 nrm;
    float2 nrm2_;
    float face;
    int _end_pad_0;
};

struct PolyForm {
    uint n;
    float r0_;
    float jit;
    float spread;
    float stretch;
};

static const bool STONE_EDGE = false;

struct FragmentInput_fsStone {
    float2 uv : LOC0;
    nointerpolation float3 col : LOC1;
    nointerpolation float2 seed_3 : LOC2;
    nointerpolation uint flags : LOC3;
    nointerpolation float px : LOC4;
    nointerpolation float fuel : LOC5;
    float4 pos : SV_Position;
};

float sqr(float x)
{
    return (x * x);
}

float atan2z(float y, float x_1)
{
    bool local_1 = (bool)0;

    if ((x_1 == 0.0)) {
        local_1 = (y == 0.0);
    } else {
        local_1 = false;
    }
    bool _e10 = local_1;
    return (_e10 ? 0.0 : atan2(y, x_1));
}

uint pcgHash(uint v)
{
    uint s = ((v * 747796405u) + 2891336453u);
    uint w_1 = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
}

float cobbleZ(float2 seed)
{
    return (((0.45 + (0.55 * seed.x)) * (0.62 + (0.18 * seed.y))) * 0.95);
}

bool stoneClip(float sd, float aa)
{
    bool local_2 = (bool)0;

    if (!((sd <= 0.0))) {
        local_2 = (sd >= aa);
    } else {
        local_2 = true;
    }
    bool _e11 = local_2;
    return (STONE_EDGE ? _e11 : (sd > 0.0));
}

float grainLine(float d, float nat, float k, float pxw)
{
    float w_2 = max(nat, (k * pxw));
    return ((1.0 - smoothstep(0.0, w_2, d)) * min(((4.0 * nat) / w_2), 1.0));
}

float grainRim(float sd_1, float nat_1, float pxw_1)
{
    float w_3 = max(nat_1, pxw_1);
    return ((1.0 - smoothstep(0.0, w_3, -(sd_1))) * pow((nat_1 / w_3), 0.33333334));
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

float grainHash(float2 seed_1, float k_1)
{
    uint2 s_1 = naga_f2u32(((seed_1 * 65536.0) + (0.5).xx));
    const uint _e18 = pcgHash((naga_f2u32((k_1 + 0.5)) * 2654435769u));
    const float _e20 = renderHash(((s_1.x | (s_1.y << 16u)) ^ _e18));
    return _e20;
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

float grainNoise(float2 p)
{
    float2 q_1 = mul(p, float2x2(float2(0.8, 0.6), float2(-0.6, 0.8)));
    float2 c_2 = floor(q_1);
    float2 f_1 = frac(q_1);
    float2 w_4 = (((f_1 * f_1) * f_1) * ((f_1 * ((f_1 * 6.0) - (15.0).xx)) + (10.0).xx));
    const float _e23 = grainNoiseGrad(c_2, f_1);
    const float _e32 = grainNoiseGrad((c_2 + float2(1.0, 0.0)), (f_1 - float2(1.0, 0.0)));
    const float _e43 = grainNoiseGrad((c_2 + float2(0.0, 1.0)), (f_1 - float2(0.0, 1.0)));
    const float _e52 = grainNoiseGrad((c_2 + float2(1.0, 1.0)), (f_1 - float2(1.0, 1.0)));
    float n_2 = lerp(lerp(_e23, _e32, w_4.x), lerp(_e43, _e52, w_4.x), w_4.y);
    return clamp((0.5 + (0.9 * n_2)), 0.0, 1.0);
}

float grainDots(float2 q, float size, float dens)
{
    float2 c_3 = floor(q);
    float2 h = frac((sin(float2(dot(c_3, float2(127.1, 311.7)), dot(c_3, float2(269.5, 183.3)))) * 43758.547));
    float d_1 = length(((frac(q) - (0.5).xx) - ((h - (0.5).xx) * max((1.0 - (2.0 * size)), 0.0))));
    return ((frac(((h.x * 7.13) + (h.y * 3.1))) < dens) ? (1.0 - smoothstep((size * 0.6), size, d_1)) : 0.0);
}

StoneOut framboidSurf(SO i_1)
{
    StoneOut o_1 = (StoneOut)0;
    float3 grime = (float3)0;

    float rot = (i_1.seed.x * 6.2831855);
    float2 ax = float2(cos(rot), sin(rot));
    const float _e10 = grainHash(i_1.seed, 1.0);
    float squash = (1.0 + (0.22 * _e10));
    float2 u0_ = (i_1.uv / (0.85).xx);
    float2 u_1 = float2((dot(u0_, ax) * squash), dot(u0_, float2(-(ax.y), ax.x)));
    const float _e29 = atan2z(u_1.y, u_1.x);
    float lumps = (((1.0 + (0.04 * sin(((_e29 * 3.0) + (i_1.seed.y * 20.0))))) + (0.04 * sin(((_e29 * 5.0) + (i_1.seed.x * 31.0))))) + (0.025 * sin(((_e29 * 7.0) + (i_1.seed.y * 9.0)))));
    float env = (length(u_1) * lumps);
    if ((env >= 1.12)) {
        discard;
    }
    float e = min(env, 0.999);
    float dome = sqrt((1.0 - (e * e)));
    float2 g = (((u_1 * (asin(e) / max(length(u_1), 0.001))) * 4.2) + (i_1.seed * 9.0));
    float2 cell = float2(1.0, 1.7320508);
    float2 a = ((g - (cell * floor((g / cell)))) - float2(0.5, 0.8660254));
    float2 b = (((g - float2(0.5, 0.8660254)) - (cell * floor(((g - float2(0.5, 0.8660254)) / cell)))) - float2(0.5, 0.8660254));
    float2 nb = ((dot(a, a) < dot(b, b)) ? a : b);
    float2 id_1 = (g - nb);
    float3 h_1 = frac((sin(float3(dot(id_1, float2(127.1, 311.7)), dot(id_1, float2(269.5, 183.3)), dot(id_1, float2(419.2, 371.9)))) * 43758.547));
    float2 off = (nb - ((h_1.xy - (0.5).xx) * 0.2));
    float2 cr = float2(cos((h_1.z * 6.2831855)), sin((h_1.z * 6.2831855)));
    float2 lo = float2(dot(off, cr), dot(off, float2(-(cr.y), cr.x)));
    float facet = ((h_1.x > 0.5) ? (max(abs(lo.x), abs(lo.y)) * 1.15) : (abs(lo.x) + abs(lo.y)));
    float rr = ((lerp(length(off), facet, (0.45 + (0.4 * h_1.y))) / (0.45 + (0.27 * h_1.y))) + ((h_1.x > 0.94) ? 2.0 : 0.0));
    float cpx = (((0.85 * i_1.px) * max(dome, 0.05)) / 4.2);
    float seen = smoothstep(4.0, 9.0, cpx);
    float sph = (sqrt(max((1.0 - (rr * rr)), 0.0)) * seen);
    if (((env - (0.09 * sph)) >= 1.0)) {
        discard;
    }
    float2 sl = (((-1.1 * u_1) / (max(dome, 0.2)).xx) - ((((1.6 * off) / (max(sph, 0.3)).xx) * (0.4 + (0.6 * dome))) * seen));
    float2 slope = (((sl.x / squash) * ax) + (sl.y * float2(-(ax.y), ax.x)));
    float gw = max(0.15, (3.0 / max(cpx, 0.001)));
    float gap = lerp(0.2, smoothstep((0.925 - (0.5 * gw)), (0.925 + (0.5 * gw)), rr), seen);
    float det = smoothstep(18.0, 70.0, i_1.px);
    const float _e278 = grainHash(i_1.seed, 101.0);
    const float _e285 = grainNoise(((u_1 * 3.5) + (i_1.seed * 11.0)));
    float blot_1 = lerp(0.45, smoothstep(0.3, 0.8, _e285), seen);
    grime = lerp((1.0).xxx, float3(0.62, 0.56, 0.42), (clamp((((_e278 * _e278) * 1.6) * blot_1), 0.0, 1.0) * 0.7));
    float3 _e308 = grime;
    const float _e320 = grainDots(((u_1 * 6.0) + (i_1.seed * 5.0)), 0.25, (0.05 + (0.12 * _e278)));
    grime = (_e308 * (1.0 - ((0.5 * _e320) * det)));
    float3 _e342 = grime;
    o_1.col = float4((((i_1.col * (1.0 - (0.6 * gap))) * lerp(1.0, (0.75 + (0.5 * h_1.y)), seen)) * _e342), (1.0 - smoothstep(0.92, 1.0, (env - (0.09 * sph)))));
    o_1.surf = float4(slope, gap, (float(i_1.flags) + (i_1.fuel * 0.45)));
    StoneOut _e361 = o_1;
    const StoneOut stoneout = _e361;
    return stoneout;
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

Poly grainPoly(float2 w, float2 seed_2, uint n, float r0_, float jit, float spread, bool chip)
{
    Poly p_1 = (Poly)0;
    uint k_2 = 0u;
    bool local_3 = (bool)0;

    p_1.sd = -1000000000.0;
    p_1.sd2_ = -1000000000.0;
    p_1.nrm = float2(1.0, 0.0);
    float2 _e18 = p_1.nrm;
    p_1.nrm2_ = _e18;
    p_1.face = 0.0;
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e77 = k_2;
            k_2 = (_e77 + 1u);
        }
        loop_init = false;
        uint _e23 = k_2;
        if ((_e23 < n)) {
        } else {
            break;
        }
        {
            uint _e25 = k_2;
            uint _e27 = k_2;
            const float _e31 = grainHash(seed_2, (float(_e27) + 2.0));
            float at = (((float(_e25) + (jit * (_e31 - 0.5))) * 6.2831855) / float(n));
            float2 dir = float2(cos(at), sin(at));
            uint _e48 = k_2;
            const float _e52 = grainHash(seed_2, (float(_e48) + 11.0));
            float dk = (dot(w, dir) - (r0_ * ((1.0 - (0.5 * spread)) + (spread * _e52))));
            float _e58 = p_1.sd;
            if ((dk > _e58)) {
                float _e62 = p_1.sd;
                p_1.sd2_ = _e62;
                float2 _e65 = p_1.nrm;
                p_1.nrm2_ = _e65;
                p_1.sd = dk;
                p_1.nrm = dir;
                uint _e69 = k_2;
                p_1.face = float(_e69);
            } else {
                float _e72 = p_1.sd2_;
                if ((dk > _e72)) {
                    p_1.sd2_ = dk;
                    p_1.nrm2_ = dir;
                }
            }
        }
    }
    if (chip) {
        const float _e82 = grainHash(seed_2, 19.0);
        local_3 = (_e82 > 0.5);
    } else {
        local_3 = false;
    }
    bool _e86 = local_3;
    if (_e86) {
        const float _e88 = grainHash(seed_2, 23.0);
        float ca = (_e88 * 6.2831855);
        const float _e96 = grainHash(seed_2, 29.0);
        float2 c_4 = ((float2(cos(ca), sin(ca)) * r0_) * (0.55 + (0.2 * _e96)));
        const float _e103 = grainHash(seed_2, 31.0);
        float sp = (0.5 + (0.5 * _e103));
        float2 n1_ = float2(cos(((ca + 1.5708) + sp)), sin(((ca + 1.5708) + sp)));
        float2 n2_ = float2(cos(((ca - 1.5708) - (sp * 0.7))), sin(((ca - 1.5708) - (sp * 0.7))));
        float d1_ = dot((w - c_4), n1_);
        float d2_ = dot((w - c_4), n2_);
        float cut = -(max(d1_, d2_));
        float _e137 = p_1.sd;
        if ((cut > _e137)) {
            float _e141 = p_1.sd;
            p_1.sd2_ = _e141;
            float2 _e144 = p_1.nrm;
            p_1.nrm2_ = _e144;
            p_1.sd = cut;
            p_1.nrm = ((d1_ > d2_) ? -(n1_) : -(n2_));
            p_1.face = 9.0;
        }
    }
    Poly _e153 = p_1;
    const Poly poly = _e153;
    return poly;
}

float grainRough(float sd_2, float2 u, float2 H_1, float amp, float pxw_2)
{
    float n_1 = (float)0;
    float r = (float)0;

    float2 o_3 = (H_1 * 37.0);
    const float _e10 = grainNoise(((u * 9.0) + o_3));
    n_1 = ((0.65 * _e10) * (1.0 - smoothstep(0.03, 0.07, pxw_2)));
    float fine = (1.0 - smoothstep(0.008, 0.02, pxw_2));
    if ((fine > 0.0)) {
        float _e27 = n_1;
        const float _e32 = grainNoise(((u * 31.0) + o_3.yx));
        n_1 = (_e27 + ((0.35 * _e32) * fine));
    }
    float _e37 = n_1;
    r = (sd_2 + (amp * _e37));
    const float _e42 = grainHash(H_1, 103.0);
    if ((_e42 > 0.55)) {
        const float _e46 = grainHash(H_1, 104.0);
        float ca_1 = (_e46 * 6.2831855);
        float _e49 = r;
        const float _e51 = grainHash(H_1, 105.0);
        r = max(_e49, ((0.08 + (0.08 * _e51)) - length((u - (float2(cos(ca_1), sin(ca_1)) * 0.72)))));
    }
    float _e65 = r;
    return _e65;
}

StoneOut mineralSurf(SO i_2)
{
    float stretch = 1.0;
    float sd_3 = 0.0;
    float2 ls = (0.0).xx;
    float alb = 1.0;
    float edge = 0.0;
    float hz = 0.0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;
    float2 form = (0.0).xx;
    float2 tilt = (0.0).xx;
    float h1_ = 1000000000.0;
    float h2_ = 1000000000.0;
    float fid = 0.0;
    float2 form2_ = (0.0).xx;
    uint k_3 = 0u;
    uint k_4 = 0u;
    float h1_1 = -1.0;
    float h2_1 = -1.0;
    float sdm = 1000000000.0;
    float2 top = (0.0).xx;
    uint k_5 = 0u;
    float blot = 0.45;
    bool local_7 = (bool)0;
    float3 grime_1 = (float3)0;
    StoneOut o_2 = (StoneOut)0;

    uint ty_1 = ((i_2.flags >> 3u) & 7u);
    float rot_1 = (i_2.seed.x * 6.2831855);
    float2 ax_1 = float2(cos(rot_1), sin(rot_1));
    float2 ay = float2(-(ax_1.y), ax_1.x);
    float2 u_2 = float2(dot(i_2.uv, ax_1), dot(i_2.uv, ay));
    float aa_1 = (1.5 / max(i_2.px, 1.0));
    float pxw_3 = (1.0 / max(i_2.px, 1.0));
    float det_1 = smoothstep(18.0, 70.0, i_2.px);
    float det2_ = smoothstep(70.0, 260.0, i_2.px);
    float facets = smoothstep(4.0, 14.0, i_2.px);
    float2 H_2 = i_2.seed;
    if (!((ty_1 <= 2u))) {
        local_4 = (ty_1 == 6u);
    } else {
        local_4 = true;
    }
    bool _e66 = local_4;
    if (_e66) {
        bool shell = (ty_1 == 6u);
        const PolyForm _e69 = polyForm(ty_1, H_2);
        uint n_3 = _e69.n;
        float r0_1 = _e69.r0_;
        float jit_1 = _e69.jit;
        float spread_1 = _e69.spread;
        stretch = _e69.stretch;
        float _e76 = stretch;
        float2 w_5 = float2((u_2.x / _e76), u_2.y);
        const Poly _e82 = grainPoly(w_5, H_2, n_3, r0_1, jit_1, spread_1, (ty_1 != 2u));
        const float _e87 = grainRough(_e82.sd, u_2, H_2, (shell ? 0.02 : 0.03), pxw_3);
        sd_3 = _e87;
        float _e88 = sd_3;
        const bool _e89 = stoneClip(_e88, aa_1);
        if (_e89) {
            discard;
        }
        const float _e91 = grainHash(H_2, 7.0);
        float steep = (shell ? 2.2 : (1.3 + (1.6 * _e91)));
        const float _e99 = grainHash(H_2, 5.0);
        const float _e105 = grainHash(H_2, 5.0);
        if (!((ty_1 == 1u))) {
            local_5 = (ty_1 == 2u);
        } else {
            local_5 = true;
        }
        bool _e118 = local_5;
        float bevel = (r0_1 * (shell ? 0.07 : (_e118 ? (0.12 + (0.08 * _e105)) : (0.28 + (0.25 * _e99)))));
        float _e123 = sd_3;
        float t = smoothstep(0.0, bevel, -(_e123));
        if (!((ty_1 == 0u))) {
            local_6 = (ty_1 == 2u);
        } else {
            local_6 = true;
        }
        bool faceted = local_6;
        if (faceted) {
            uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
            bool loop_init_1 = true;
            while(true) {
                if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                if (!loop_init_1) {
                    uint _e212 = k_3;
                    k_3 = (_e212 + 1u);
                }
                loop_init_1 = false;
                uint _e153 = k_3;
                if ((_e153 < n_3)) {
                } else {
                    break;
                }
                {
                    uint _e155 = k_3;
                    uint _e157 = k_3;
                    const float _e161 = grainHash(H_2, (float(_e157) + 2.0));
                    float at_1 = (((float(_e155) + (jit_1 * (_e161 - 0.5))) * 6.2831855) / float(n_3));
                    float2 dir_1 = float2(cos(at_1), sin(at_1));
                    uint _e173 = k_3;
                    const float _e177 = grainHash(H_2, (float(_e173) + 81.0));
                    float sk = (steep * (0.8 + (0.6 * _e177)));
                    uint _e189 = k_3;
                    const float _e193 = grainHash(H_2, (float(_e189) + 11.0));
                    float hk = (-(sk) * (dot(w_5, dir_1) - (r0_1 * ((1.0 - (0.5 * spread_1)) + (spread_1 * _e193)))));
                    float _e199 = h1_;
                    if ((hk < _e199)) {
                        float _e201 = h1_;
                        h2_ = _e201;
                        float2 _e202 = form;
                        form2_ = _e202;
                        h1_ = hk;
                        form = (-(sk) * dir_1);
                        uint _e205 = k_3;
                        fid = float(_e205);
                    } else {
                        float _e207 = h2_;
                        if ((hk < _e207)) {
                            h2_ = hk;
                            form2_ = (-(sk) * dir_1);
                        }
                    }
                }
            }
            const float _e216 = grainHash(H_2, 90.0);
            uint ns = ((ty_1 == 2u) ? 2u : (3u + naga_f2u32((_e216 * 3.99))));
            uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
            bool loop_init_2 = true;
            while(true) {
                if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
                loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
                if (!loop_init_2) {
                    uint _e324 = k_4;
                    k_4 = (_e324 + 1u);
                }
                loop_init_2 = false;
                uint _e227 = k_4;
                if ((_e227 < ns)) {
                } else {
                    break;
                }
                {
                    uint _e229 = k_4;
                    uint _e231 = k_4;
                    const float _e235 = grainHash(H_2, (float(_e231) + 91.0));
                    uint _e247 = k_4;
                    const float _e256 = grainHash(H_2, 92.0);
                    float at_2 = ((ty_1 == 2u) ? ((((float(_e247) + 0.25) * 6.2831855) / 2.0) + (0.1 * (_e256 - 0.5))) : (((((float(_e229) + _e235) - 0.5) * 6.2831855) / float(ns)) + (H_2.y * 6.2831855)));
                    float2 dir_2 = float2(cos(at_2), sin(at_2));
                    uint _e273 = k_4;
                    const float _e277 = grainHash(H_2, (float(_e273) + 93.0));
                    float sk_1 = (((ty_1 == 2u) ? 0.9 : 0.35) + (0.5 * _e277));
                    uint _e281 = k_4;
                    const float _e285 = grainHash(H_2, (float(_e281) + 95.0));
                    uint _e291 = k_4;
                    const float _e295 = grainHash(H_2, (float(_e291) + 96.0));
                    float hk_1 = ((r0_1 * (0.45 + (0.4 * _e285))) + (sk_1 * ((r0_1 * ((ty_1 == 2u) ? 0.0 : (0.2 + (0.4 * _e295)))) - dot(w_5, dir_2))));
                    float _e309 = h1_;
                    if ((hk_1 < _e309)) {
                        float _e311 = h1_;
                        h2_ = _e311;
                        float2 _e312 = form;
                        form2_ = _e312;
                        h1_ = hk_1;
                        form = (-(sk_1) * dir_2);
                        uint _e315 = k_4;
                        fid = (float(_e315) + 20.0);
                    } else {
                        float _e319 = h2_;
                        if ((hk_1 < _e319)) {
                            h2_ = hk_1;
                            form2_ = (-(sk_1) * dir_2);
                        }
                    }
                }
            }
            const float _e327 = grainHash(H_2, 13.0);
            const float _e329 = grainHash(H_2, 17.0);
            float2 tv = ((float2(_e327, _e329) - (0.5).xx) * 0.5);
            const float _e337 = grainHash(H_2, 97.0);
            float htop = ((ty_1 == 2u) ? 1000000000.0 : ((r0_1 * (0.75 + (0.2 * _e337))) + dot(w_5, tv)));
            float _e349 = h1_;
            if ((htop < _e349)) {
                float _e351 = h1_;
                h2_ = _e351;
                float2 _e352 = form;
                form2_ = _e352;
                h1_ = htop;
                form = tv;
                fid = 40.0;
            } else {
                float _e354 = h2_;
                if ((htop < _e354)) {
                    h2_ = htop;
                    form2_ = tv;
                }
            }
            float _e360 = h2_;
            float _e361 = h1_;
            float fline = (1.0 - smoothstep(0.0, max(0.012, (2.0 * pxw_3)), (_e360 - _e361)));
            float2 _e367 = form;
            float2 _e368 = form2_;
            form = lerp(_e367, _e368, (0.5 * fline));
            float _e372 = h2_;
            float _e373 = h1_;
            const float _e377 = grainLine((_e372 - _e373), 0.012, 2.0, pxw_3);
            const float _e383 = grainNoise(((w_5 * 3.5) + (H_2 * 13.0)));
            const float _e392 = grainNoise(((w_5 * 6.0) + (H_2 * 3.0)));
            float milk = (smoothstep(0.5, 0.8, _e383) * smoothstep(0.35, 0.7, _e392));
            float _e397 = fid;
            const float _e400 = grainHash(H_2, (_e397 + 41.0));
            float _e412 = h1_;
            alb = (((lerp(1.0, (0.95 + (0.1 * _e400)), facets) * (1.0 - (0.2 * _e377))) * (0.72 + (0.3 * clamp((_e412 / (r0_1 * 0.8)), 0.0, 1.0)))) * (1.0 - ((0.22 * milk) * det_1)));
            float _e430 = sd_3;
            const float _e432 = grainRim(_e430, 0.06, pxw_3);
            edge = max(_e432, (0.35 * _e377));
            float _e436 = h1_;
            hz = max(_e436, 0.0);
        } else {
            const float _e440 = grainHash(H_2, 13.0);
            const float _e442 = grainHash(H_2, 17.0);
            float2 top_1 = (((float2(_e440, _e442) - (0.5).xx) * 0.9) - ((w_5 / (r0_1).xx) * (shell ? 1.6 : 0.8)));
            float ridge = (1.0 - smoothstep(0.0, max(0.025, (1.5 * pxw_3)), (_e82.sd - _e82.sd2_)));
            const float _e472 = grainLine((_e82.sd - _e82.sd2_), 0.025, 1.5, pxw_3);
            const float _e476 = grainHash(H_2, (_e82.face + 41.0));
            alb = (lerp(lerp(1.0, (0.95 + (0.1 * _e476)), facets), 1.0, t) * (1.0 - ((0.25 * _e472) * (1.0 - t))));
            float _e493 = sd_3;
            const float _e496 = grainRim(_e493, (bevel * 1.3), pxw_3);
            edge = max(_e496, ((0.5 * _e472) * (1.0 - t)));
            form = ((-(lerp(_e82.nrm, _e82.nrm2_, (0.5 * ridge))) * (steep * (1.0 - t))) + (top_1 * t));
            hz = (((steep * bevel) * 0.8) * t);
        }
        if ((ty_1 == 0u)) {
            const float _e522 = grainHash(H_2, 47.0);
            float fa = (_e522 * 6.2831855);
            float2 fc = ((float2(cos(fa), sin(fa)) * r0_1) * 0.95);
            float2 fv = (w_5 - fc);
            float fd = length(fv);
            const float _e539 = grainHash(H_2, 49.0);
            float conch = (smoothstep((r0_1 * 0.9), (r0_1 * 0.2), fd) * step(0.65, _e539));
            float2 _e543 = tilt;
            const float _e551 = grainHash(H_2, 50.0);
            const float _e559 = atan2z(fv.y, fv.x);
            tilt = (_e543 + ((((((fv / (max(fd, 0.001)).xx) * 0.1) * sin(((fd * (34.0 + (20.0 * _e551))) + (1.5 * sin((_e559 * 3.0)))))) * conch) * conch) * det_1));
            const float _e573 = grainHash(H_2, 51.0);
            const float _e578 = grainHash(H_2, 51.0);
            float2 cn = float2(cos((_e573 * 6.2831855)), sin((_e578 * 6.2831855)));
            const float _e585 = grainHash(H_2, 52.0);
            float cdist = (dot(w_5, cn) - ((_e585 - 0.5) * r0_1));
            const float _e604 = grainLine(abs((cdist + (0.04 * sin((dot(w_5, float2(-(cn.y), cn.x)) * 17.0))))), 0.008, 1.0, pxw_3);
            const float _e606 = grainHash(H_2, 53.0);
            float crack = (((_e604 * step(0.4, _e606)) * det_1) * t);
            float _e612 = alb;
            alb = (_e612 * (1.0 - (0.25 * crack)));
            float2 _e618 = tilt;
            tilt = (_e618 + (((cn * float(sign(cdist))) * crack) * 0.5));
            const float _e626 = grainHash(H_2, 57.0);
            float ia = (_e626 * 6.2831855);
            float2 iq = mul(w_5, float2x2(float2(cos(ia), sin(ia)), float2(-(sin(ia)), cos(ia))));
            const float _e640 = grainHash(H_2, 58.0);
            float iy = ((iq.y - ((_e640 - 0.5) * r0_1)) + (0.03 * sin((iq.x * 9.0))));
            float _e652 = alb;
            const float _e663 = grainDots(((float2(iq.x, iy) * 70.0) + float2(0.0, 0.5)), 0.25, 0.75);
            alb = (_e652 * (1.0 - (((0.45 * _e663) * (1.0 - smoothstep(0.004, 0.012, abs(iy)))) * det2_)));
            float _e677 = alb;
            const float _e684 = grainHash(H_2, 55.0);
            const float _e690 = grainDots(((w_5 * 13.0) + (H_2 * 9.0)), (0.1 + (0.12 * _e684)), 0.12);
            const float _e703 = grainDots(((w_5 * 37.0) + (H_2 * 4.0)), 0.12, 0.08);
            alb = (_e677 * ((1.0 - ((0.35 * _e690) * det_1)) - ((0.25 * _e703) * det_1)));
        }
        if ((ty_1 == 1u)) {
            float _e711 = alb;
            alb = (_e711 * (1.0 + ((0.1 * det2_) * smoothstep(0.55, 0.9, sin((((w_5.x * 140.0) + (5.0 * sin(((w_5.y * 17.0) + (H_2.x * 20.0))))) + (3.0 * sin((w_5.x * 11.0)))))))));
            const float _e744 = grainHash(H_2, 61.0);
            float cf = (5.0 + (4.0 * _e744));
            const float _e752 = grainHash(H_2, 63.0);
            float cy = ((w_5.y * cf) + (_e752 * 9.0));
            float ck = floor(cy);
            float cd = (abs(((frac(cy) - 0.5) - (0.3 * (frac((sin((ck * 12.9898)) * 437.585)) - 0.5)))) / cf);
            const float _e776 = grainLine(cd, (0.05 / cf), 1.5, pxw_3);
            float riser = (_e776 * step(0.35, frac((sin((ck * 78.233)) * 437.585))));
            float2 _e786 = tilt;
            tilt = (_e786 + (((float2(0.0, 1.8) * riser) * det_1) * t));
            float _e794 = alb;
            alb = (_e794 * (1.0 - (((0.15 * riser) * det_1) * t)));
            float _e802 = alb;
            const float _e807 = grainHash(H_2, 65.0);
            alb = (_e802 * (1.0 + ((0.1 * det_1) * ((smoothstep(-0.25, 0.25, sin(((w_5.x * (10.0 + (8.0 * _e807))) + (2.0 * sin((w_5.y * 3.0)))))) * 2.0) - 1.0))));
        }
        if ((ty_1 == 2u)) {
            const float _e836 = grainHash(H_2, 67.0);
            float st = (sin(((w_5.y * (150.0 + (60.0 * _e836))) + (2.5 * sin(((w_5.x * 5.0) + (H_2.y * 9.0)))))) * (0.5 + (0.5 * sin(((w_5.y * 23.0) + (H_2.x * 7.0))))));
            float _e868 = tilt.y;
            tilt.y = (_e868 + ((0.08 * st) * det_1));
            float c1_ = abs((frac(((dot(w_5, float2(0.83, 0.56)) * 18.0) + (H_2.x * 5.0))) - 0.5));
            float c2_ = abs((frac(((dot(w_5, float2(0.83, -0.56)) * 15.0) + (H_2.y * 5.0))) - 0.5));
            float _e901 = alb;
            alb = (_e901 * (1.0 + (((0.5 * det2_) * (1.0 - smoothstep(0.0, 0.04, min(c1_, c2_)))) * step(0.5, frac((sin(dot(floor((w_5 * 9.0)), float2(12.9, 78.2))) * 437.5))))));
            float _e928 = alb;
            alb = (_e928 * (1.0 + ((0.06 * st) * det_1)));
        }
        if (shell) {
            const float _e936 = grainHash(H_2, 71.0);
            float ha = (_e936 * 6.2831855);
            const float _e944 = grainHash(H_2, 72.0);
            float2 hc = ((float2(cos(ha), sin(ha)) * r0_1) * (1.5 + _e944));
            float2 hv = (w_5 - hc);
            float hd = length(hv);
            float2 hr = (hv / (hd).xx);
            float2 hp = float2(-(hr.y), hr.x);
            const float _e957 = grainHash(H_2, 73.0);
            float gk = (hd * (26.0 + (16.0 * _e957)));
            float2 _e963 = tilt;
            tilt = (_e963 + ((((hr * 0.5) * pow(abs(cos((gk + (1.7 * sin((gk * 0.37)))))), 6.0)) * float(sign(cos((gk + (1.7 * sin((gk * 0.37)))))))) * det_1));
            float rib = dot(hr, (float2(-(hc.y), hc.x) / (length(hc)).xx));
            float2 _e996 = tilt;
            const float _e1000 = grainHash(H_2, 74.0);
            const float _e1010 = grainHash(H_2, 75.0);
            tilt = (_e996 + ((((hp * 0.35) * cos((rib * (30.0 + (20.0 * _e1000))))) * det_1) * step(0.4, _e1010)));
            float _e1015 = alb;
            const float _e1017 = grainHash(H_2, 76.0);
            alb = (_e1015 * ((1.0 + (0.14 * sin(((hd * (8.0 + (6.0 * _e1017))) + (H_2.x * 20.0))))) + ((0.08 * det2_) * sin(((hd * 160.0) + (2.0 * sin((hd * 31.0))))))));
        }
        float2 _e1046 = form;
        float2 _e1047 = tilt;
        ls = (_e1046 + (_e1047 * (faceted ? 1.0 : t)));
        float2 _e1056 = ls;
        ls = lerp(((-1.4 * w_5) / (r0_1).xx), _e1056, lerp(0.25, 1.0, facets));
    } else {
        if ((ty_1 == 3u)) {
            const float _e1064 = grainHash(H_2, 1.0);
            stretch = (1.0 + (0.45 * _e1064));
            float _e1070 = stretch;
            float2 w_6 = float2((u_2.x / _e1070), u_2.y);
            float rho = length(w_6);
            float2 c_5 = (w_6 / (max(rho, 0.0001)).xx);
            float wob = (((1.0 + ((0.06 * ((c_5.x * c_5.x) - (c_5.y * c_5.y))) * sin((H_2.x * 30.0)))) + ((0.05 * dot(c_5, float2(cos((H_2.y * 40.0)), sin((H_2.y * 40.0))))) * ((((4.0 * c_5.x) * c_5.x) * c_5.x) - (3.0 * c_5.x)))) + ((0.04 * c_5.y) * (((3.0 * c_5.x) * c_5.x) - (c_5.y * c_5.y))));
            float r0_2 = ((0.55 + (0.15 * H_2.y)) * wob);
            const float _e1142 = grainRough((rho - r0_2), u_2, H_2, 0.012, pxw_3);
            sd_3 = _e1142;
            float _e1143 = sd_3;
            const bool _e1144 = stoneClip(_e1143, aa_1);
            if (_e1144) {
                discard;
            }
            float q_2 = min((rho / r0_2), 0.995);
            float hgt = sqrt((1.0 - (q_2 * q_2)));
            ls = ((-2.2 * w_6) / ((r0_2 * max(hgt, 0.22))).xx);
            hz = ((0.7 * r0_2) * hgt);
            const float _e1169 = grainDots(((w_6 * 26.0) + (H_2 * 5.0)), 0.3, 0.6);
            const float _e1182 = grainDots(((w_6 * 75.0) + (H_2 * 2.0)), 0.35, 0.5);
            const float _e1194 = grainDots(((w_6 * 9.0) + (H_2 * 3.0)), 0.45, 0.5);
            alb = (((1.0 - ((0.18 * _e1169) * det_1)) - ((0.15 * _e1182) * det2_)) + ((0.12 * (_e1194 - 0.3)) * det_1));
            float _e1201 = sd_3;
            const float _e1204 = grainRim(_e1201, (0.15 * r0_2), pxw_3);
            edge = _e1204;
        } else {
            if ((ty_1 == 4u)) {
                const float _e1209 = grainHash(H_2, 3.0);
                uint N = (7u + naga_f2u32((_e1209 * 4.99)));
                const float _e1215 = grainHash(H_2, 1.0);
                float gr = (0.22 + (0.1 * _e1215));
                const float _e1221 = grainHash(H_2, 5.0);
                const float _e1227 = grainHash(H_2, 7.0);
                float dth = ((0.8 + (0.3 * _e1221)) * ((_e1227 > 0.5) ? 1.0 : -1.0));
                float rN = exp((gr * float((N - 1u))));
                float sc = (0.7 / (1.55 * rN));
                float2 w_7 = (u_2 + float2(((rN * sc) * 0.25), 0.0));
                uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
                bool loop_init_3 = true;
                while(true) {
                    if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
                    loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
                    if (!loop_init_3) {
                        uint _e1307 = k_5;
                        k_5 = (_e1307 + 1u);
                    }
                    loop_init_3 = false;
                    uint _e1260 = k_5;
                    if ((_e1260 < N)) {
                    } else {
                        break;
                    }
                    {
                        uint _e1262 = k_5;
                        float rk = (exp((gr * float(_e1262))) * sc);
                        uint _e1267 = k_5;
                        float th = (float(_e1267) * dth);
                        float rad = (rk * 0.6);
                        float2 dv = (w_7 - (float2(cos(th), sin(th)) * rk));
                        float dd = length(dv);
                        float _e1278 = sdm;
                        sdm = min(_e1278, (dd - rad));
                        uint _e1290 = k_5;
                        float hk_2 = ((sqrt(max(((rad * rad) - (dd * dd)), 0.0)) * float((dd < rad))) + (float(_e1290) * 0.0001));
                        float _e1295 = h1_1;
                        if ((hk_2 > _e1295)) {
                            float _e1297 = h1_1;
                            h2_1 = _e1297;
                            h1_1 = hk_2;
                            top = (-(dv) / (max(hk_2, (rad * 0.3))).xx);
                        } else {
                            float _e1304 = h2_1;
                            if ((hk_2 > _e1304)) {
                                h2_1 = hk_2;
                            }
                        }
                    }
                }
                float _e1309 = sdm;
                const float _e1311 = grainRough(_e1309, u_2, H_2, 0.01, pxw_3);
                sd_3 = _e1311;
                float _e1312 = sd_3;
                const bool _e1313 = stoneClip(_e1312, aa_1);
                if (_e1313) {
                    discard;
                }
                float2 _e1314 = top;
                ls = (_e1314 * 1.4);
                float _e1317 = h1_1;
                hz = _e1317;
                float _e1318 = h1_1;
                float _e1319 = h2_1;
                const float _e1323 = grainLine((_e1318 - _e1319), 0.035, 2.0, pxw_3);
                float _e1324 = h2_1;
                float suture = (_e1323 * step(0.001, _e1324));
                const float _e1339 = grainDots(((w_7 * 50.0) + (H_2 * 7.0)), 0.3, 0.7);
                alb = ((1.0 - (0.4 * suture)) * (1.0 - ((0.3 * _e1339) * det_1)));
                float _e1346 = sd_3;
                const float _e1348 = grainRim(_e1346, 0.035, pxw_3);
                edge = max(_e1348, (0.5 * suture));
            } else {
                if ((ty_1 == 5u)) {
                    const float _e1355 = grainHash(H_2, 9.0);
                    if ((_e1355 < 0.6)) {
                        float r0_3 = (0.52 + (0.15 * H_2.y));
                        float rho_1 = length(u_2);
                        sd_3 = (rho_1 - r0_3);
                        float _e1365 = sd_3;
                        const bool _e1366 = stoneClip(_e1365, aa_1);
                        if (_e1366) {
                            discard;
                        }
                        float q_3 = (rho_1 / r0_3);
                        const float _e1378 = sqr(((q_3 - 0.9) / 0.06));
                        float dr = ((-0.2 * q_3) - ((4.4 * (q_3 - 0.9)) * exp(-(_e1378))));
                        ls = (((u_2 / (max(rho_1, 0.0001)).xx) * dr) * 2.5);
                        float _e1392 = sd_3;
                        hz = ((r0_3 * 0.08) * smoothstep(0.0, 0.04, -(_e1392)));
                        const float _e1400 = grainHash(H_2, 11.0);
                        float rows = float((18u + naga_f2u32((_e1400 * 18.0))));
                        const float _e1408 = atan2z(u_2.y, u_2.x);
                        const float _e1416 = grainHash(H_2, 13.0);
                        float2 ac = float2((frac(((_e1408 / 6.2831855) * rows)) - 0.5), (frac((q_3 * (8.0 + (5.0 * _e1416)))) - 0.5));
                        float pore = (((1.0 - smoothstep(0.18, 0.32, length(ac))) * smoothstep(0.15, 0.25, q_3)) * (1.0 - smoothstep(0.82, 0.86, q_3)));
                        alb = (1.0 - ((0.45 * pore) * det_1));
                        float _e1447 = sd_3;
                        const float _e1449 = grainRim(_e1447, 0.1, pxw_3);
                        edge = _e1449;
                    } else {
                        float Wd = (0.17 + (0.06 * H_2.y));
                        float2 e_1 = (u_2 / float2(0.75, Wd));
                        float rho_2 = length(e_1);
                        sd_3 = ((rho_2 - 1.0) * Wd);
                        float _e1462 = sd_3;
                        const bool _e1463 = stoneClip(_e1462, aa_1);
                        if (_e1463) {
                            discard;
                        }
                        float hgt_1 = sqrt(max((1.0 - (rho_2 * rho_2)), 0.04));
                        ls = ((-0.8 * float2((e_1.x / 0.75), (e_1.y / Wd))) / (hgt_1).xx);
                        hz = ((0.6 * Wd) * hgt_1);
                        const float _e1484 = grainHash(H_2, 11.0);
                        float rib_1 = (1.0 - smoothstep(0.12, 0.3, abs((frac((u_2.x * (26.0 + (10.0 * _e1484)))) - 0.5))));
                        float raphe = (((1.0 - smoothstep(0.0, 0.012, abs(u_2.y))) * smoothstep(0.05, 0.08, abs(u_2.x))) * (1.0 - smoothstep(0.8, 0.9, abs(e_1.x))));
                        alb = ((1.0 - (((0.3 * rib_1) * det_1) * smoothstep(0.25, 0.4, abs(e_1.y)))) * (1.0 - ((0.5 * raphe) * det_1)));
                        float _e1537 = sd_3;
                        const float _e1539 = grainRim(_e1537, 0.06, pxw_3);
                        edge = _e1539;
                    }
                } else {
                    float L = (0.68 + (0.15 * H_2.y));
                    const float _e1546 = grainHash(H_2, 3.0);
                    float rr_1 = (0.08 + (0.05 * _e1546));
                    const float _e1554 = grainHash(H_2, 5.0);
                    float2 w_8 = float2(u_2.x, (u_2.y - ((((_e1554 - 0.5) * 0.5) * u_2.x) * u_2.x)));
                    float cx = clamp(w_8.x, -(L), L);
                    float rad_1 = (rr_1 * (1.0 - (0.7 * pow((abs(cx) / L), 3.0))));
                    float2 dv_1 = float2((w_8.x - cx), w_8.y);
                    float dd_1 = length(dv_1);
                    sd_3 = (dd_1 - rad_1);
                    float _e1583 = sd_3;
                    const bool _e1584 = stoneClip(_e1583, aa_1);
                    if (_e1584) {
                        discard;
                    }
                    float q_4 = min((dd_1 / rad_1), 0.995);
                    ls = ((((-1.5 * dv_1) / (max(dd_1, 0.0001)).xx) * q_4) / (max(sqrt((1.0 - (q_4 * q_4))), 0.2)).xx);
                    hz = (rad_1 * sqrt((1.0 - (q_4 * q_4))));
                    alb = (1.0 - (((0.4 * (1.0 - smoothstep(0.0, (0.2 * rad_1), abs(w_8.y)))) * step(abs(w_8.x), (L * 0.85))) * det_1));
                    float _e1627 = sd_3;
                    const float _e1630 = grainRim(_e1627, (0.5 * rad_1), pxw_3);
                    edge = _e1630;
                }
            }
        }
    }
    float _e1631 = alb;
    const float _e1639 = grainDots(((u_2 * 55.0) + (H_2 * 17.0)), 0.35, 0.16);
    const float _e1652 = grainDots(((u_2 * 85.0) + (H_2 * 23.0)), 0.3, 0.1);
    alb = (_e1631 * ((1.0 - ((0.3 * _e1639) * det2_)) + ((0.25 * _e1652) * det2_)));
    const float _e1659 = grainHash(H_2, 101.0);
    float _e1660 = sd_3;
    float low = (1.0 - smoothstep(0.0, 0.25, -(_e1660)));
    if ((facets > 0.0)) {
        const float _e1676 = grainNoise(((u_2 * 4.0) + (H_2 * 11.0)));
        const float _e1684 = grainNoise(((u_2 * 11.0) + (H_2 * 29.0)));
        blot = lerp(0.45, smoothstep(0.3, 0.8, ((0.7 * _e1676) + (0.3 * _e1684))), facets);
    }
    float _e1699 = blot;
    if (!((ty_1 == 5u))) {
        local_7 = (ty_1 == 7u);
    } else {
        local_7 = true;
    }
    bool _e1720 = local_7;
    float film = (clamp((((_e1659 * _e1659) * 1.8) * (((0.35 * low) * facets) + ((0.65 * _e1699) * (0.5 + (0.5 * low))))), 0.0, 1.0) * (_e1720 ? 0.4 : 0.75));
    grime_1 = lerp((1.0).xxx, (((i_2.flags & 1u) != 0u) ? float3(0.6, 0.76, 0.48) : float3(0.68, 0.58, 0.4)), film);
    if ((det_1 > 0.0)) {
        const float _e1750 = grainNoise(((u_2 * 21.0) + (H_2 * 3.0)));
        float3 _e1751 = grime_1;
        const float _e1773 = grainDots((((u_2 * 9.0) + (H_2 * 5.0)) + float2((0.35 * _e1750), (0.35 - (0.35 * _e1750)))), (0.18 + (0.12 * _e1750)), (0.04 + (0.1 * _e1659)));
        grime_1 = (_e1751 * (1.0 - ((0.45 * _e1773) * det_1)));
    }
    float3 _e1780 = grime_1;
    const float _e1793 = grainDots(((u_2 * 38.0) + (H_2 * 31.0)), 0.3, (0.3 * _e1659));
    grime_1 = (_e1780 + ((float3(0.22, 0.2, 0.16) * _e1793) * det_1));
    float _e1799 = ls.x;
    float _e1800 = stretch;
    float _e1804 = ls.y;
    float2 slope_1 = (((_e1799 / _e1800) * ax_1) + (_e1804 * ay));
    float _e1809 = alb;
    float3 _e1811 = grime_1;
    float _e1813 = sd_3;
    const float _e1819 = cobbleZ(i_2.seed);
    float _e1822 = sd_3;
    o_2.col = float4(((i_2.col * _e1809) * _e1811), ((_e1822 <= 0.0) ? (1.0 + _e1819) : (1.0 - smoothstep(0.0, aa_1, _e1813))));
    const float _e1829 = cobbleZ(i_2.seed);
    float _e1832 = hz;
    float _e1838 = edge;
    o_2.surf = float4(slope_1, (((0.35 * _e1829) + _e1832) * i_2.px), (float(i_2.flags) + (0.45 * _e1838)));
    StoneOut _e1843 = o_2;
    const StoneOut stoneout_1 = _e1843;
    return stoneout_1;
}

StoneOut fsStone(FragmentInput_fsStone fragmentinput_fsstone)
{
    SO i = { float4(fragmentinput_fsstone.pos.xyz, 1.0 / fragmentinput_fsstone.pos.w), fragmentinput_fsstone.uv, fragmentinput_fsstone.col, fragmentinput_fsstone.seed_3, fragmentinput_fsstone.flags, fragmentinput_fsstone.px, fragmentinput_fsstone.fuel };
    StoneOut o = (StoneOut)0;
    bool local = (bool)0;

    if (((i.flags & 4u) != 0u)) {
        const StoneOut _e7 = framboidSurf(i);
        o = _e7;
    } else {
        const StoneOut _e8 = mineralSurf(i);
        o = _e8;
    }
    float _e11 = o.col.w;
    float _e16 = o.col.w;
    if (!((_e16 >= 1.0))) {
        float _e24 = o.col.w;
        local = (_e24 <= 0.0);
    } else {
        local = true;
    }
    bool _e28 = local;
    if ((STONE_EDGE ? _e28 : (_e11 < 1.0))) {
        discard;
    }
    float _e33 = o.col.w;
    if ((_e33 >= 1.0)) {
        float _e40 = o.col.w;
        o.col.w = (((i.flags & 2u) != 0u) ? 1.99 : (((i.flags & 4u) != 0u) ? 1.97 : _e40));
    }
    if (STONE_EDGE) {
        float _e60 = o.col.w;
        o.surf.w = _e60;
    }
    StoneOut _e61 = o;
    const StoneOut stoneout_2 = _e61;
    return stoneout_2;
}
