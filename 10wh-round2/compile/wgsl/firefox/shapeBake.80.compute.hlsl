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

static const uint SHAPE_TILE = 64u;
static const uint SHAPE_COLS = 32u;

ByteAddressBuffer genomes : register(t2);
RWTexture2D<snorm float4> shapeOut : register(u24);
RWTexture2D<uint> shapePlanOut : register(u25);
RWByteAddressBuffer shapeList : register(u26);

float atan2z(float y, float x)
{
    bool local = (bool)0;

    if ((x == 0.0)) {
        local = (y == 0.0);
    } else {
        local = false;
    }
    bool _e10 = local;
    return (_e10 ? 0.0 : atan2(y, x));
}

uint pcgHash(uint v)
{
    uint s_12 = ((v * 747796405u) + 2891336453u);
    uint w = (((s_12 >> ((s_12 >> 28u) + 4u)) ^ s_12) * 277803737u);
    return ((w >> 22u) ^ w);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
}

float polygonRadius(float a, float sides, float roundness)
{
    float sector = (6.2831855 / sides);
    float th = (a - (sector * floor(((a / sector) + 0.5))));
    return lerp((cos((sector * 0.5)) / cos(th)), 1.0, roundness);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

uint choosePlan(Genome g, uint role)
{
    bool local_1 = (bool)0;

    uint gene = naga_mod((naga_f2u32(g.shape) + (role * 5u)), 12u);
    const float _e14 = renderHash((g.serial ^ g.sig[0].x));
    if ((_e14 > 0.28)) {
        return gene;
    }
    if ((g.calcify > 0.55)) {
        return ((naga_mod(gene, 2u) == 0u) ? 4u : 7u);
    }
    if ((g.adhesion > 0.7)) {
        return ((naga_mod(gene, 2u) == 0u) ? 3u : 10u);
    }
    if ((g.advect < 0.18)) {
        local_1 = (g.swim < 0.25);
    } else {
        local_1 = false;
    }
    bool _e46 = local_1;
    if (_e46) {
        return 9u;
    }
    if ((g.photo > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 11u : 3u);
    }
    if ((g.dFlesh > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 2u : 1u);
    }
    if ((g.swim > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 6u : 5u);
    }
    return gene;
}

float smin(float a_1, float b, float k)
{
    float h = (max((k - abs((a_1 - b))), 0.0) / max(k, 1e-5));
    return (min(a_1, b) - (((h * h) * k) * 0.25));
}

float smax(float a_2, float b_1, float k_1)
{
    const float _e5 = smin(-(a_2), -(b_1), k_1);
    return -(_e5);
}

float sdSeg(float2 p, float2 a_3, float2 b_2)
{
    float2 pa = (p - a_3);
    float2 ba = (b_2 - a_3);
    float h_1 = clamp((dot(pa, ba) / max(dot(ba, ba), 1e-6)), 0.0, 1.0);
    return length((pa - (ba * h_1)));
}

float facetSD(float2 q, float radius, float sides_1, float rounding, float calcify)
{
    float c = smoothstep(0.35, 0.92, calcify);
    if ((c < 0.01)) {
        return (length(q) - radius);
    }
    const float _e14 = atan2z(q.y, q.x);
    float meanR = lerp((0.5 + (0.5 * cos((6.2831855 / (2.0 * sides_1))))), 1.0, rounding);
    const float _e34 = polygonRadius((_e14 + (0.14 * sin(((_e14 * 3.0) + 1.7)))), sides_1, rounding);
    float r_1 = lerp(1.0, (_e34 / max(meanR, 0.6)), c);
    return (length(q) - (radius * r_1));
}

float loboseSD(float2 q_1, float2 s, float time, float calcify_1)
{
    const float _e6 = atan2z(q_1.y, q_1.x);
    float lobes = (3.0 + floor((s.x * 3.0)));
    float ph = ((s.y * 6.2831855) + (time * 0.23));
    float w1_ = (0.13 * sin(((_e6 * lobes) + ph)));
    float w2_ = (0.065 * cos((((_e6 * (lobes - 1.0)) - (ph * 0.7)) + 0.8)));
    float w3_ = (0.032 * sin(((_e6 * (lobes + 2.0)) + (s.x * 5.0))));
    float edge = (((0.72 + w1_) + w2_) + w3_);
    const float _e56 = facetSD(q_1, edge, (8.0 + floor((s.y * 3.0))), 0.55, calcify_1);
    return _e56;
}

float radiateSD(float2 q_2, float2 s_1, bool filose, float calcify_2)
{
    const float _e6 = atan2z(q_2.y, q_2.x);
    float r_2 = length(q_2);
    float arms = (filose ? (5.0 + floor((s_1.x * 3.0))) : (3.0 + floor((s_1.x * 2.0))));
    float bend = ((0.28 * sin(((r_2 * 3.8) + (s_1.y * 5.0)))) + (0.14 * sin(((_e6 * 2.0) + s_1.y))));
    float c_1 = max(0.0, cos(((_e6 * arms) + bend)));
    float lobe = (filose ? pow(c_1, 3.2) : pow(c_1, 1.9));
    float core = (filose ? 0.36 : 0.39);
    float reach = ((filose ? 0.5 : 0.47) + (0.055 * sin(((_e6 * 3.0) + (s_1.x * 6.2831855)))));
    float armSD = ((r_2 - (core + (reach * lobe))) * (filose ? 0.68 : 0.76));
    const float _e75 = facetSD(q_2, (core + 0.06), 9.0, 0.55, calcify_2);
    const float _e79 = smin(_e75, armSD, (filose ? 0.12 : 0.16));
    return _e79;
}

float desmidSD(float2 q_3, float2 s_2, float calcify_3)
{
    float side = ((q_3.x > 0.0) ? 1.0 : -1.0);
    float2 v_1 = (q_3 - float2((side * 0.4), (0.025 * side)));
    const float _e17 = atan2z(v_1.y, v_1.x);
    float nScallop = (4.0 + floor((s_2.x * 3.0)));
    float edge_1 = (0.41 + (0.055 * cos(((_e17 * nScallop) + ((side * s_2.y) * 1.5)))));
    const float _e41 = facetSD((v_1 * float2(1.08, 0.9)), edge_1, 8.0, 0.45, calcify_3);
    const float _e48 = sdSeg(q_3, float2(-0.34, 0.0), float2(0.34, 0.0));
    float isthmus = (_e48 - 0.15);
    const float _e52 = smin(_e41, isthmus, 0.12);
    return _e52;
}

float hornSD(float2 q_4, float2 s_3, float calcify_4)
{
    const float _e10 = facetSD((q_4 * float2(1.22, 0.92)), 0.59, 6.0, 0.48, calcify_4);
    const float _e29 = sdSeg((q_4 - float2(0.0, ((0.05 * q_4.x) * q_4.x))), float2(0.08, 0.18), float2((0.2 + (s_3.y * 0.1)), 0.7));
    float h1_ = ((_e29 - lerp(0.14, 0.042, clamp(((q_4.y - 0.16) / 0.56), 0.0, 1.0))) * 2.2);
    const float _e62 = sdSeg((q_4 + float2(((0.04 * q_4.y) * q_4.y), 0.0)), float2(-0.08, -0.16), float2((-0.3 - (s_3.x * 0.08)), -0.68));
    float h2_ = ((_e62 - lerp(0.13, 0.04, clamp(((-(q_4.y) - 0.14) / 0.56), 0.0, 1.0))) * 2.2);
    const float _e79 = smin(h1_, h2_, 0.12);
    const float _e81 = smin(_e10, _e79, 0.14);
    return _e81;
}

float spindleSD(float2 q_5, float2 s_4, float calcify_5)
{
    float curve = ((0.14 * sin(((q_5.x * 3.0) + (s_4.y * 3.0)))) + (((s_4.x - 0.5) * 0.14) * (1.0 - (q_5.x * q_5.x))));
    float2 v_2 = float2(q_5.x, (q_5.y + curve));
    float u = clamp((v_2.x / 0.9), -1.0, 1.0);
    float r_3 = (((0.37 * pow(max(0.0, (1.0 - (u * u))), 0.58)) * (1.0 + (0.12 * u))) + 0.03);
    const float _e57 = sdSeg(v_2, float2(-0.86, 0.0), float2(0.86, 0.0));
    float d = (_e57 - r_3);
    return (d * 0.85);
}

float slipperSD(float2 q_6, float2 s_5, float calcify_6)
{
    float2 v_3 = float2(q_6.x, ((q_6.y + (0.11 * q_6.x)) + (0.055 * sin(((q_6.x * 4.5) + s_5.y)))));
    const float _e30 = facetSD((v_3 * float2(0.82, 1.36)), (0.72 - (0.065 * q_6.x)), 10.0, 0.6, calcify_6);
    float mouth = (length(((v_3 - float2(0.08, 0.44)) * float2(0.95, 1.55))) - 0.24);
    const float _e44 = smax(_e30, -(mouth), 0.11);
    return _e44;
}

float spiralSD(float2 q_7, float2 s_6, float calcify_7)
{
    float sd_1 = 10.0;
    uint j = 0u;

    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e40 = j;
            j = (_e40 + 1u);
        }
        loop_init = false;
        uint _e7 = j;
        if ((_e7 < 6u)) {
        } else {
            break;
        }
        {
            uint _e10 = j;
            float t = (float(_e10) / 5.0);
            float a_4 = ((t * 5.2) + (s_6.y * 0.7));
            float2 c_2 = (float2(cos(a_4), sin(a_4)) * (0.11 + (t * 0.36)));
            const float _e35 = facetSD((q_7 - c_2), (0.2 + (t * 0.23)), 8.0, 0.5, calcify_7);
            float _e36 = sd_1;
            const float _e38 = smin(_e36, _e35, 0.075);
            sd_1 = _e38;
        }
    }
    float _e42 = sd_1;
    return _e42;
}

float vacuolateSD(float2 q_8, float2 s_7, float calcify_8)
{
    const float _e5 = atan2z(q_8.y, q_8.x);
    const float _e27 = facetSD(q_8, ((0.79 + (0.05 * sin(((_e5 * 4.0) + (s_7.y * 5.0))))) + (0.03 * cos(((_e5 * 3.0) - 0.7)))), 9.0, 0.5, calcify_8);
    float2 center_ = float2((0.15 + (s_7.x * 0.26)), 0.08);
    float hole = (length(((q_8 - center_) * float2(1.0, 1.1))) - (0.33 + (s_7.x * 0.09)));
    const float _e49 = smax(_e27, -(hole), 0.085);
    return _e49;
}

float bellSD(float2 q_9, float2 s_8, float calcify_9)
{
    float2 v_4 = (q_9 - float2(0.22, 0.02));
    float u_1 = clamp(((v_4.x + 0.42) / 0.8), 0.0, 1.0);
    float cupW = ((0.14 + (0.34 * smoothstep(0.0, 0.82, u_1))) + (0.06 * smoothstep(0.75, 1.0, u_1)));
    const float _e34 = sdSeg(v_4, float2(-0.36, 0.0), float2(0.32, 0.0));
    float cup = (_e34 - cupW);
    float disc = (length(((v_4 - float2(0.56, 0.0)) * float2(1.2, 0.95))) - 0.26);
    const float _e49 = smax(cup, -(disc), 0.1);
    float2 sv = float2(q_9.x, (q_9.y - (0.11 * sin(((q_9.x * 6.5) + (s_8.y * 6.2831855))))));
    const float _e70 = sdSeg(sv, float2(-0.92, 0.0), float2(-0.14, 0.0));
    float stalk = (_e70 - 0.052);
    const float _e74 = smin(_e49, stalk, 0.13);
    return _e74;
}

float chainSD(float2 q_10, float2 s_9, float calcify_10)
{
    float sd_2 = 10.0;
    uint j_1 = 0u;
    bool local_2 = (bool)0;

    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e66 = j_1;
            j_1 = (_e66 + 1u);
        }
        loop_init_1 = false;
        uint _e7 = j_1;
        if ((_e7 < 4u)) {
        } else {
            break;
        }
        {
            uint _e10 = j_1;
            float x_1 = ((float(_e10) - 1.5) * 0.41);
            float2 v_5 = (q_10 - float2(x_1, (0.13 * sin(((x_1 * 4.8) + (s_9.y * 5.0))))));
            uint _e27 = j_1;
            if (!((_e27 == 1u))) {
                uint _e33 = j_1;
                local_2 = (_e33 == 2u);
            } else {
                local_2 = true;
            }
            bool _e37 = local_2;
            uint _e43 = j_1;
            float r_4 = ((0.27 + (0.04 * float(_e37))) + (0.025 * sin(((float(_e43) * 2.1) + (s_9.x * 5.0)))));
            const float _e61 = facetSD((v_5 * float2(0.95, 1.06)), r_4, 7.0, 0.55, calcify_10);
            float _e62 = sd_2;
            const float _e64 = smin(_e62, _e61, 0.085);
            sd_2 = _e64;
        }
    }
    float _e68 = sd_2;
    return _e68;
}

float latticeSD(float2 q_11, float2 s_10, float calcify_11)
{
    float2 v_6 = float2(q_11.x, (q_11.y + (0.09 * sin(((q_11.x * 3.6) + (s_10.y * 3.0))))));
    float c_3 = smoothstep(0.3, 0.85, calcify_11);
    float p_1 = lerp(1.42, 1.1, c_3);
    float ax = pow(((abs(v_6.x) * 1.02) + 0.0001), p_1);
    float ay = pow(((abs(v_6.y) * 1.78) + 0.0001), p_1);
    float lens = ((pow((ax + ay), (1.0 / p_1)) - lerp(0.92, 1.02, c_3)) * 0.65);
    return lens;
}

float2 morphOf(Genome g_1)
{
    const float _e6 = renderHash((g_1.serial ^ g_1.sig[0].y));
    const float _e14 = renderHash(((g_1.serial ^ g_1.sig[1].x) ^ 917u));
    return float2(_e6, _e14);
}

float bodySD(float2 q_12, uint shape, float2 s_11, float time_1, float calcify_12)
{
    switch(shape) {
        case 1u: {
            const float _e6 = radiateSD(q_12, s_11, true, calcify_12);
            return _e6;
        }
        case 2u: {
            const float _e8 = radiateSD(q_12, s_11, false, calcify_12);
            return _e8;
        }
        case 3u: {
            const float _e9 = desmidSD(q_12, s_11, calcify_12);
            return _e9;
        }
        case 4u: {
            const float _e10 = hornSD(q_12, s_11, calcify_12);
            return _e10;
        }
        case 5u: {
            const float _e11 = spindleSD(q_12, s_11, calcify_12);
            return _e11;
        }
        case 6u: {
            const float _e12 = slipperSD(q_12, s_11, calcify_12);
            return _e12;
        }
        case 7u: {
            const float _e13 = spiralSD(q_12, s_11, calcify_12);
            return _e13;
        }
        case 8u: {
            const float _e14 = vacuolateSD(q_12, s_11, calcify_12);
            return _e14;
        }
        case 9u: {
            const float _e15 = bellSD(q_12, s_11, calcify_12);
            return _e15;
        }
        case 10u: {
            const float _e16 = chainSD(q_12, s_11, calcify_12);
            return _e16;
        }
        case 11u: {
            const float _e17 = latticeSD(q_12, s_11, calcify_12);
            return _e17;
        }
        default: {
            const float _e18 = loboseSD(q_12, s_11, time_1, calcify_12);
            return _e18;
        }
    }
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

typedef uint4 ret_Constructarray3_uint4_[3];
ret_Constructarray3_uint4_ Constructarray3_uint4_(uint4 arg0, uint4 arg1, uint4 arg2) {
    uint4 ret[3] = { arg0, arg1, arg2 };
    return ret;
}

Genome ConstructGenome(uint4 arg0[3], uint4 arg1, float arg2, float arg3, float arg4, float arg5, float arg6, float arg7, float arg8, float arg9, float arg10, float arg11, float arg12, float arg13, float arg14, float arg15, float arg16, float arg17, float arg18, float arg19, float arg20, float arg21, float arg22, float arg23, float arg24, uint arg25, uint arg26, uint arg27, float arg28, uint arg29, float arg30, float arg31, float arg32, float arg33, float4 arg34, float4 arg35) {
    Genome ret = (Genome)0;
    ret.sig = arg0;
    ret.dev = arg1;
    ret.radius = arg2;
    ret.beta = arg3;
    ret.force = arg4;
    ret.drag = arg5;
    ret.metab = arg6;
    ret.lifespan = arg7;
    ret.reproE = arg8;
    ret.share = arg9;
    ret.dGlint = arg10;
    ret.dHusk = arg11;
    ret.dFlesh = arg12;
    ret.mutRate = arg13;
    ret.hue = arg14;
    ret.sat = arg15;
    ret.lum = arg16;
    ret.size = arg17;
    ret.shape = arg18;
    ret.pulse = arg19;
    ret.roleHue = arg20;
    ret.advect = arg21;
    ret.swim = arg22;
    ret.align = arg23;
    ret.photo = arg24;
    ret.col = arg25;
    ret.parent = arg26;
    ret.serial = arg27;
    ret.born = arg28;
    ret.depth = arg29;
    ret.adhesion = arg30;
    ret.calcify = arg31;
    ret.topt = arg32;
    ret.tol = arg33;
    ret.beat = arg34;
    ret.tail = arg35;
    return ret;
}

[numthreads(8, 8, 1)]
void shapeBake(uint3 wg : SV_GroupID, uint3 lid : SV_GroupThreadID)
{
    float4 sd = (0.0).xxxx;
    uint plans = 0u;
    uint r = 0u;

    uint k_2; shapeList.InterlockedOr((1u + wg.z)*4, 0, k_2);
    Genome g_2 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_2*224+0+0)), asuint(genomes.Load4(k_2*224+0+16)), asuint(genomes.Load4(k_2*224+0+32))), asuint(genomes.Load4(k_2*224+48)), asfloat(genomes.Load(k_2*224+64)), asfloat(genomes.Load(k_2*224+68)), asfloat(genomes.Load(k_2*224+72)), asfloat(genomes.Load(k_2*224+76)), asfloat(genomes.Load(k_2*224+80)), asfloat(genomes.Load(k_2*224+84)), asfloat(genomes.Load(k_2*224+88)), asfloat(genomes.Load(k_2*224+92)), asfloat(genomes.Load(k_2*224+96)), asfloat(genomes.Load(k_2*224+100)), asfloat(genomes.Load(k_2*224+104)), asfloat(genomes.Load(k_2*224+108)), asfloat(genomes.Load(k_2*224+112)), asfloat(genomes.Load(k_2*224+116)), asfloat(genomes.Load(k_2*224+120)), asfloat(genomes.Load(k_2*224+124)), asfloat(genomes.Load(k_2*224+128)), asfloat(genomes.Load(k_2*224+132)), asfloat(genomes.Load(k_2*224+136)), asfloat(genomes.Load(k_2*224+140)), asfloat(genomes.Load(k_2*224+144)), asfloat(genomes.Load(k_2*224+148)), asfloat(genomes.Load(k_2*224+152)), asuint(genomes.Load(k_2*224+156)), asuint(genomes.Load(k_2*224+160)), asuint(genomes.Load(k_2*224+164)), asfloat(genomes.Load(k_2*224+168)), asuint(genomes.Load(k_2*224+172)), asfloat(genomes.Load(k_2*224+176)), asfloat(genomes.Load(k_2*224+180)), asfloat(genomes.Load(k_2*224+184)), asfloat(genomes.Load(k_2*224+188)), asfloat(genomes.Load4(k_2*224+192)), asfloat(genomes.Load4(k_2*224+208)));
    const float2 _e11 = morphOf(g_2);
    uint2 x_2 = ((wg.xy * 8u) + lid.xy);
    float2 q_13 = (((((float2(x_2) + (0.5).xx) / (64.0).xx) * 2.0) - (1.0).xx) * 1.25);
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e55 = r;
            r = (_e55 + 1u);
        }
        loop_init_2 = false;
        uint _e38 = r;
        if ((_e38 < 4u)) {
        } else {
            break;
        }
        {
            uint _e41 = r;
            const uint _e42 = choosePlan(g_2, _e41);
            uint _e43 = r;
            const float _e47 = bodySD(q_13, _e42, _e11, 0.0, g_2.calcify);
            sd[min(uint(_e43), 3u)] = _e47;
            uint _e48 = plans;
            uint _e50 = r;
            plans = (_e48 | (_e42 << (8u * _e50)));
        }
    }
    uint2 tile = uint2(naga_mod(k_2, SHAPE_COLS), naga_div(k_2, SHAPE_COLS));
    float4 _e66 = sd;
    shapeOut[((tile * SHAPE_TILE) + x_2)] = clamp(_e66, (-1.0).xxxx, (1.0).xxxx);
    if (all((x_2 == (0u).xx))) {
        uint _e77 = plans;
        shapePlanOut[tile] = uint4(_e77, 0u, 0u, 0u);
        return;
    } else {
        return;
    }
}
