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

struct Thermal {
    float perf;
    float stress;
    float x;
    bool torpid;
};

struct Flagellum {
    uint id;
    float time;
    float phase;
    float effort;
    float2 root;
    uint n1_;
    uint n2_;
    uint n3_;
    uint n4_;
    uint n5_;
    uint info;
};

struct FlagView {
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
};

struct FlagVO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    nointerpolation float3 col : LOC1;
    float shade : LOC2;
};

static const float2 TO_LIGHT = float2(-0.633, -0.774);
static const uint FIRST_LIFE = 5u;
static const uint NONE = 4294967295u;

ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
ByteAddressBuffer intent : register(t3);
cbuffer view : register(b9) { FlagView view; }
ByteAddressBuffer flagellaR : register(t10);
ByteAddressBuffer flagListR : register(t11);
ByteAddressBuffer focus : register(t12);
ByteAddressBuffer heatField : register(t13);

struct VertexOutput_vsFlagellum {
    float2 uv : LOC0;
    nointerpolation float3 col : LOC1;
    float shade : LOC2;
    float4 pos : SV_Position;
};

float2 dirz(float2 v)
{
    return ((dot(v, v) > 1e-20) ? normalize(v) : float2(1.0, 0.0));
}

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
}

float thermoOf(Genome g)
{
    return (float((g.dev.w & 255u)) / 255.0);
}

Thermal ConstructThermal(float arg0, float arg1, float arg2, bool arg3) {
    Thermal ret = (Thermal)0;
    ret.perf = arg0;
    ret.stress = arg1;
    ret.x = arg2;
    ret.torpid = arg3;
    return ret;
}

Thermal thermalState(Genome g_1, float t, float specBonus, float torporAt, float flat, float warm)
{
    float x = ((t - g_1.topt) / max(g_1.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_1.tol - 2.0) / 13.0), 0.0, 1.0))));
    float y = ((x > 0.0) ? (max((x - flat), 0.0) / warm) : min((x + flat), 0.0));
    bool torpid = (x < -(torporAt));
    const Thermal thermal = ConstructThermal((torpid ? 0.0 : (peak * exp((-(y) * y)))), smoothstep(0.3, 0.9, abs(x)), x, torpid);
    return thermal;
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float blockAt(uint base, float2 p)
{
    float2 _e4 = view.world;
    int2 g_2 = naga_f2i32(_e4);
    float2 u = (p - (0.5).xx);
    int2 i = naga_f2i32(floor(u));
    float2 t_3 = (u - floor(u));
    int x0_ = naga_mod(asint(asuint(naga_mod(i.x, g_2.x)) + asuint(g_2.x)), g_2.x);
    int x1_ = naga_mod(asint(asuint(x0_) + asuint(int(1))), g_2.x);
    int y0_ = naga_mod(asint(asuint(naga_mod(i.y, g_2.y)) + asuint(g_2.y)), g_2.y);
    int y1_ = naga_mod(asint(asuint(y0_) + asuint(int(1))), g_2.y);
    uint row0_ = (base + uint(asint(asuint(y0_) * asuint(g_2.x))));
    uint row1_ = (base + uint(asint(asuint(y1_) * asuint(g_2.x))));
    float _e47 = asfloat(heatField.Load((row0_ + uint(x0_))*4));
    float _e52 = asfloat(heatField.Load((row0_ + uint(x1_))*4));
    float _e59 = asfloat(heatField.Load((row1_ + uint(x0_))*4));
    float _e64 = asfloat(heatField.Load((row1_ + uint(x1_))*4));
    return lerp(lerp(_e47, _e52, t_3.x), lerp(_e59, _e64, t_3.x), t_3.y);
}

float waterTempAt(float2 p_1)
{
    const float _e2 = blockAt(0u, p_1);
    return _e2;
}

bool kindOn(uint k_1)
{
    uint _e5 = asuint(focus.Load((k_1 >> 5u)*4));
    return (((_e5 >> (k_1 & 31u)) & 1u) == 1u);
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

bool focusPass(Particle p_2, uint index)
{
    bool local_4 = (bool)0;

    uint _e4 = view.focusOn;
    if ((_e4 == 0u)) {
        return true;
    }
    uint k_2 = p_2.kind;
    const bool _e9 = kindOn(k_2);
    if (!(_e9)) {
        return false;
    }
    if ((k_2 < FIRST_LIFE)) {
        return true;
    }
    uint _e17 = view.roleMask;
    const uint _e19 = roleOf(p_2.info);
    if ((((_e17 >> _e19) & 1u) == 0u)) {
        return false;
    }
    uint _e28 = view.stateMode;
    if ((_e28 == 0u)) {
        return true;
    }
    Genome g_3 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_2*224+0+0)), asuint(genomes.Load4(k_2*224+0+16)), asuint(genomes.Load4(k_2*224+0+32))), asuint(genomes.Load4(k_2*224+48)), asfloat(genomes.Load(k_2*224+64)), asfloat(genomes.Load(k_2*224+68)), asfloat(genomes.Load(k_2*224+72)), asfloat(genomes.Load(k_2*224+76)), asfloat(genomes.Load(k_2*224+80)), asfloat(genomes.Load(k_2*224+84)), asfloat(genomes.Load(k_2*224+88)), asfloat(genomes.Load(k_2*224+92)), asfloat(genomes.Load(k_2*224+96)), asfloat(genomes.Load(k_2*224+100)), asfloat(genomes.Load(k_2*224+104)), asfloat(genomes.Load(k_2*224+108)), asfloat(genomes.Load(k_2*224+112)), asfloat(genomes.Load(k_2*224+116)), asfloat(genomes.Load(k_2*224+120)), asfloat(genomes.Load(k_2*224+124)), asfloat(genomes.Load(k_2*224+128)), asfloat(genomes.Load(k_2*224+132)), asfloat(genomes.Load(k_2*224+136)), asfloat(genomes.Load(k_2*224+140)), asfloat(genomes.Load(k_2*224+144)), asfloat(genomes.Load(k_2*224+148)), asfloat(genomes.Load(k_2*224+152)), asuint(genomes.Load(k_2*224+156)), asuint(genomes.Load(k_2*224+160)), asuint(genomes.Load(k_2*224+164)), asfloat(genomes.Load(k_2*224+168)), asuint(genomes.Load(k_2*224+172)), asfloat(genomes.Load(k_2*224+176)), asfloat(genomes.Load(k_2*224+180)), asfloat(genomes.Load(k_2*224+184)), asfloat(genomes.Load(k_2*224+188)), asfloat(genomes.Load4(k_2*224+192)), asfloat(genomes.Load4(k_2*224+208)));
    float e = (p_2.energy / g_3.reproE);
    uint _e40 = view.stateMode;
    if ((_e40 == 1u)) {
        return (e < 0.35);
    }
    uint _e47 = view.stateMode;
    if ((_e47 == 2u)) {
        return (e > 0.85);
    }
    uint _e54 = view.stateMode;
    if ((_e54 >= 4u)) {
        uint4 it = asuint(intent.Load4(index*16));
        const float _e61 = waterTempAt(p_2.pos);
        const float _e62 = thermoOf(g_3);
        if ((it.w != NONE)) {
            local_4 = (it.w != it.z);
        } else {
            local_4 = false;
        }
        bool _e78 = local_4;
        float warmth = (_e61 + ((4.0 * _e62) * (1.0 + (0.5 * (float((it.z != NONE)) + float(_e78))))));
        const Thermal _e91 = thermalState(g_3, warmth, 0.25, 1.25, 0.5, 0.6);
        uint _e98 = view.stateMode;
        return ((_e98 == 5u) ? _e91.torpid : (_e91.x > 0.3));
    }
    return (p_2.age > (0.8 * g_3.lifespan));
}

float2 catmull(float2 p0_, float2 p1_, float2 p2_, float2 p3_, float t_1)
{
    float t2_ = (t_1 * t_1);
    float t3_ = (t2_ * t_1);
    return (0.5 * ((((2.0 * p1_) + ((-(p0_) + p2_) * t_1)) + (((((2.0 * p0_) - (5.0 * p1_)) + (4.0 * p2_)) - p3_) * t2_)) + ((((-(p0_) + (3.0 * p1_)) - (3.0 * p2_)) + p3_) * t3_)));
}

float2 catmullT(float2 p0_1, float2 p1_1, float2 p2_1, float2 p3_1, float t_2)
{
    float t2_1 = (t_2 * t_2);
    return (0.5 * (((-(p0_1) + p2_1) + (((((4.0 * p0_1) - (10.0 * p1_1)) + (8.0 * p2_1)) - (2.0 * p3_1)) * t_2)) + (((((-3.0 * p0_1) + (9.0 * p1_1)) - (9.0 * p2_1)) + (3.0 * p3_1)) * t2_1)));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

Flagellum ConstructFlagellum(uint arg0, float arg1, float arg2, float arg3, float2 arg4, uint arg5, uint arg6, uint arg7, uint arg8, uint arg9, uint arg10) {
    Flagellum ret = (Flagellum)0;
    ret.id = arg0;
    ret.time = arg1;
    ret.phase = arg2;
    ret.effort = arg3;
    ret.root = arg4;
    ret.n1_ = arg5;
    ret.n2_ = arg6;
    ret.n3_ = arg7;
    ret.n4_ = arg8;
    ret.n5_ = arg9;
    ret.info = arg10;
    return ret;
}

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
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

VertexOutput_vsFlagellum vsFlagellum(uint vi : SV_VertexID, uint ii : SV_InstanceID)
{
    FlagVO o = (FlagVO)0;
    bool local = (bool)0;
    float2 pts[6] = (float2[6])0;
    uint k = 0u;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;

    o.pos = float4(2.0, 2.0, 0.0, 1.0);
    if (!((ii >= 16384u))) {
        uint _e16 = view.detail;
        local = (_e16 == 0u);
    } else {
        local = true;
    }
    bool _e20 = local;
    if (_e20) {
        FlagVO _e21 = o;
        const FlagVO flagvo = _e21;
        const VertexOutput_vsFlagellum flagvo_1 = { flagvo.uv, flagvo.col, flagvo.shade, flagvo.pos };
        return flagvo_1;
    }
    uint4 rec = asuint(flagListR.Load4(ii*16));
    Flagellum fl = ConstructFlagellum(asuint(flagellaR.Load(rec.x*48+0)), asfloat(flagellaR.Load(rec.x*48+4)), asfloat(flagellaR.Load(rec.x*48+8)), asfloat(flagellaR.Load(rec.x*48+12)), asfloat(flagellaR.Load2(rec.x*48+16)), asuint(flagellaR.Load(rec.x*48+24)), asuint(flagellaR.Load(rec.x*48+28)), asuint(flagellaR.Load(rec.x*48+32)), asuint(flagellaR.Load(rec.x*48+36)), asuint(flagellaR.Load(rec.x*48+40)), asuint(flagellaR.Load(rec.x*48+44)));
    uint _e29 = rec.z;
    float2 rv = float2(f16tof32(_e29), f16tof32((_e29) >> 16));
    float radius = rv.x;
    float visGain = rv.y;
    float _e35 = view.ppu;
    float px = (radius * _e35);
    float vis = (smoothstep(7.0, 20.0, px) * visGain);
    if ((vis <= 0.005)) {
        FlagVO _e43 = o;
        const FlagVO flagvo_2 = _e43;
        const VertexOutput_vsFlagellum flagvo_2_ = { flagvo_2.uv, flagvo_2.col, flagvo_2.shade, flagvo_2.pos };
        return flagvo_2_;
    }
    float2 _e47 = view.cam;
    float2 dRoot = (fl.root - _e47);
    float2 _e51 = view.world;
    float2 _e54 = view.world;
    float2 dWrap = (dRoot - (_e51 * round((dRoot / _e54))));
    float _e61 = view.ppu;
    float2 rootPx = (dWrap * _e61);
    float2 _e66 = view.res;
    if (any((abs(rootPx) > ((_e66 * 0.5) + ((px * 3.8)).xx)))) {
        FlagVO _e75 = o;
        const FlagVO flagvo_3 = _e75;
        const VertexOutput_vsFlagellum flagvo_3_ = { flagvo_3.uv, flagvo_3.col, flagvo_3.shade, flagvo_3.pos };
        return flagvo_3_;
    }
    uint side = (rec.w >> 30u);
    float sideTurn = ((side == 1u) ? -1.0 : 1.0);
    float sideSign = ((side == 0u) ? 0.0 : sideTurn);
    float effort = fl.effort;
    pts[0] = (0.0).xx;
    uint _e94 = fl.n1_;
    pts[1] = float2(f16tof32(_e94), f16tof32((_e94) >> 16));
    uint _e97 = fl.n2_;
    pts[2] = float2(f16tof32(_e97), f16tof32((_e97) >> 16));
    uint _e100 = fl.n3_;
    pts[3] = float2(f16tof32(_e100), f16tof32((_e100) >> 16));
    uint _e103 = fl.n4_;
    pts[4] = float2(f16tof32(_e103), f16tof32((_e103) >> 16));
    uint _e106 = fl.n5_;
    pts[5] = float2(f16tof32(_e106), f16tof32((_e106) >> 16));
    if ((abs(sideSign) > 0.5)) {
        float2 _e112 = pts[1];
        const float2 _e113 = dirz(_e112);
        float2 baseN = float2(-(_e113.y), _e113.x);
        uint2 loop_bound = uint2(4294967295u, 4294967295u);
        bool loop_init = true;
        while(true) {
            if (all(loop_bound == uint2(0u, 0u))) { break; }
            loop_bound -= uint2(loop_bound.y == 0u, 1u);
            if (!loop_init) {
                uint _e155 = k;
                k = (_e155 + 1u);
            }
            loop_init = false;
            uint _e120 = k;
            if ((_e120 < 6u)) {
            } else {
                break;
            }
            {
                uint _e123 = k;
                float fk = (float(_e123) * 0.2);
                float spread = ((sideSign * (0.03 + (0.38 * smoothstep(0.0, 0.85, fk)))) * radius);
                float flutter = ((((sideSign * 0.11) * radius) * fk) * sin(((fk * 5.0) - (fl.phase * 1.15))));
                uint _e148 = k;
                float2 _e150 = pts[min(uint(_e148), 5u)];
                pts[min(uint(_e148), 5u)] = (_e150 + (baseN * (spread + flutter)));
            }
        }
    }
    uint seg = (vi >> 1u);
    float edge = (((vi & 1u) == 1u) ? 1.0 : -1.0);
    float u_1 = (float(seg) / 12.0);
    float fIdx = (u_1 * 5.0);
    uint i1_ = min(naga_f2u32(floor(fIdx)), 4u);
    float lt = (fIdx - float(i1_));
    float2 p0_2 = pts[min(uint(((i1_ == 0u) ? 0u : (i1_ - 1u))), 5u)];
    float2 p1_2 = pts[min(uint(i1_), 5u)];
    float2 p2_2 = pts[min(uint((i1_ + 1u)), 5u)];
    float2 p3_2 = pts[min(uint(min((i1_ + 2u), 5u)), 5u)];
    const float2 _e197 = catmull(p0_2, p1_2, p2_2, p3_2, lt);
    const float2 _e198 = catmullT(p0_2, p1_2, p2_2, p3_2, lt);
    const float2 _e199 = dirz(_e198);
    float2 normW = float2(-(_e199.y), _e199.x);
    float halfW = max(lerp(1.55, 0.95, u_1), (px * lerp(0.044, 0.016, u_1)));
    float _e214 = view.ppu;
    float2 scr = ((rootPx + (_e197 * _e214)) + (normW * (edge * halfW)));
    float _e225 = view.res.x;
    float _e234 = view.res.y;
    o.pos = float4((scr.x / (_e225 * 0.5)), (-(scr.y) / (_e234 * 0.5)), 0.0, 1.0);
    o.uv = float2(u_1, edge);
    uint _e243 = rec.y;
    float _e248 = view.pointGain;
    float3 rawC = ((float4(_e243 & 0xFF, _e243 >> 8 & 0xFF, _e243 >> 16 & 0xFF, _e243 >> 24) / 255.0).xyz * _e248);
    float lum = dot(rawC, float3(0.2126, 0.7152, 0.0722));
    o.col = (lerp(rawC, ((max(lum, 0.14)).xxx * float3(0.89, 1.0, 1.26)), 0.68) * vis);
    uint ci = (rec.w & 1073741823u);
    uint _e272 = view.focusOn;
    if ((_e272 != 0u)) {
        local_1 = (ci < ((NagaBufferLength(parts) - 0) / 40));
    } else {
        local_1 = false;
    }
    bool _e281 = local_1;
    if (_e281) {
        uint _e287 = asuint(parts.Load(28+ci*40));
        local_2 = (_e287 == fl.id);
    } else {
        local_2 = false;
    }
    bool _e291 = local_2;
    if (_e291) {
        Particle _e296 = ConstructParticle(asfloat(parts.Load2(ci*40+0)), asfloat(parts.Load2(ci*40+8)), asuint(parts.Load(ci*40+16)), asfloat(parts.Load(ci*40+20)), asfloat(parts.Load(ci*40+24)), asuint(parts.Load(ci*40+28)), asuint(parts.Load(ci*40+32)), asuint(parts.Load(ci*40+36)));
        const bool _e297 = focusPass(_e296, ci);
        local_3 = !(_e297);
    } else {
        local_3 = false;
    }
    bool _e300 = local_3;
    if (_e300) {
        float3 _e303 = o.col;
        float3 _e311 = o.col;
        float _e316 = view.mute;
        o.col = (lerp((dot(_e303, float3(0.3, 0.5, 0.2))).xxx, _e311, 0.1) * _e316);
    }
    float2 TO_LIGHT_1 = float2(-0.6, -0.8);
    float graze = abs(dot(normW, TO_LIGHT_1));
    o.shade = ((0.52 + ((0.72 * graze) * graze)) * (0.82 + (0.35 * effort)));
    FlagVO _e334 = o;
    const FlagVO flagvo_4 = _e334;
    const VertexOutput_vsFlagellum flagvo_4_ = { flagvo_4.uv, flagvo_4.col, flagvo_4.shade, flagvo_4.pos };
    return flagvo_4_;
}
