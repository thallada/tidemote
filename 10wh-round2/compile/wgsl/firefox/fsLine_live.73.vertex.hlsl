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

struct LO {
    float4 pos : SV_Position;
    float3 col : LOC0;
};

static const uint FIRST_LIFE = 5u;
static const uint NONE = 4294967295u;
static const uint BOND_WALL = 0u;
static const uint BOND_BRIDGE = 1u;
static const uint BOND_THREAD = 2u;
static const uint BOND_PAD = 3u;
static const uint BOND_HYPHA = 4u;
static const uint BOND_STALK = 5u;
static const uint BOND_NET = 6u;
static const uint BOND_JELLY = 7u;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
ByteAddressBuffer intent : register(t3);
ByteAddressBuffer livingList : register(t4);
ByteAddressBuffer focus : register(t5);
ByteAddressBuffer heatField : register(t11);
ByteAddressBuffer segs : register(t12);

struct VertexOutput_vsLine {
    float3 col_9 : LOC0;
    float4 pos : SV_Position;
};

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
}

bool sheathOf(Genome g)
{
    bool local_2 = (bool)0;

    if ((g.photo > 0.55)) {
        local_2 = (g.tail.w >= 0.5);
    } else {
        local_2 = false;
    }
    bool _e11 = local_2;
    return _e11;
}

uint pcgHash(uint v)
{
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
}

uint orderOf(uint info_1)
{
    return (info_1 >> 30u);
}

float thermoOf(Genome g_1)
{
    return (float((g_1.dev.w & 255u)) / 255.0);
}

Thermal ConstructThermal(float arg0, float arg1, float arg2, bool arg3) {
    Thermal ret = (Thermal)0;
    ret.perf = arg0;
    ret.stress = arg1;
    ret.x = arg2;
    ret.torpid = arg3;
    return ret;
}

Thermal thermalState(Genome g_2, float t, float specBonus, float torporAt, float flat, float warm)
{
    float x = ((t - g_2.topt) / max(g_2.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_2.tol - 2.0) / 13.0), 0.0, 1.0))));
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
    int2 g_4 = naga_f2i32(_e4);
    float2 u = (p - (0.5).xx);
    int2 i = naga_f2i32(floor(u));
    float2 t_1 = (u - floor(u));
    int x0_ = naga_mod(asint(asuint(naga_mod(i.x, g_4.x)) + asuint(g_4.x)), g_4.x);
    int x1_ = naga_mod(asint(asuint(x0_) + asuint(int(1))), g_4.x);
    int y0_ = naga_mod(asint(asuint(naga_mod(i.y, g_4.y)) + asuint(g_4.y)), g_4.y);
    int y1_ = naga_mod(asint(asuint(y0_) + asuint(int(1))), g_4.y);
    uint row0_ = (base + uint(asint(asuint(y0_) * asuint(g_4.x))));
    uint row1_ = (base + uint(asint(asuint(y1_) * asuint(g_4.x))));
    float _e47 = asfloat(heatField.Load((row0_ + uint(x0_))*4));
    float _e52 = asfloat(heatField.Load((row0_ + uint(x1_))*4));
    float _e59 = asfloat(heatField.Load((row1_ + uint(x0_))*4));
    float _e64 = asfloat(heatField.Load((row1_ + uint(x1_))*4));
    return lerp(lerp(_e47, _e52, t_1.x), lerp(_e59, _e64, t_1.x), t_1.y);
}

float waterTempAt(float2 p_1)
{
    const float _e2 = blockAt(0u, p_1);
    return _e2;
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint cullIndex(uint ii_1)
{
    uint lo = 1u;
    uint hi = (uint)0;

    uint _e6 = asuint(segs.Load(0+0));
    hi = (_e6 + 1u);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        uint _e10 = hi;
        uint _e11 = lo;
        if (((_e10 - _e11) > 1u)) {
        } else {
            break;
        }
        {
            uint _e15 = lo;
            uint _e16 = hi;
            uint mid = naga_div((_e15 + _e16), 2u);
            uint _e23 = asuint(segs.Load(4+mid*8));
            if ((_e23 <= ii_1)) {
                lo = mid;
            } else {
                hi = mid;
            }
        }
    }
    uint _e26 = lo;
    uint _e29 = asuint(segs.Load(0+_e26*8));
    uint _e32 = lo;
    uint _e35 = asuint(segs.Load(4+_e32*8));
    return ((_e29 + ii_1) - _e35);
}

uint livingAt(uint ii_2)
{
    uint _e3 = view.culled;
    if ((_e3 == 1u)) {
        const uint _e6 = cullIndex(ii_2);
        return _e6;
    }
    uint _e9 = asuint(livingList.Load(ii_2*4));
    return _e9;
}

bool kindOn(uint k)
{
    uint _e5 = asuint(focus.Load((k >> 5u)*4));
    return (((_e5 >> (k & 31u)) & 1u) == 1u);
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
    bool local_3 = (bool)0;

    uint _e4 = view.focusOn;
    if ((_e4 == 0u)) {
        return true;
    }
    uint k_4 = p_2.kind;
    const bool _e9 = kindOn(k_4);
    if (!(_e9)) {
        return false;
    }
    if ((k_4 < FIRST_LIFE)) {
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
    Genome g_5 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_4*224+0+0)), asuint(genomes.Load4(k_4*224+0+16)), asuint(genomes.Load4(k_4*224+0+32))), asuint(genomes.Load4(k_4*224+48)), asfloat(genomes.Load(k_4*224+64)), asfloat(genomes.Load(k_4*224+68)), asfloat(genomes.Load(k_4*224+72)), asfloat(genomes.Load(k_4*224+76)), asfloat(genomes.Load(k_4*224+80)), asfloat(genomes.Load(k_4*224+84)), asfloat(genomes.Load(k_4*224+88)), asfloat(genomes.Load(k_4*224+92)), asfloat(genomes.Load(k_4*224+96)), asfloat(genomes.Load(k_4*224+100)), asfloat(genomes.Load(k_4*224+104)), asfloat(genomes.Load(k_4*224+108)), asfloat(genomes.Load(k_4*224+112)), asfloat(genomes.Load(k_4*224+116)), asfloat(genomes.Load(k_4*224+120)), asfloat(genomes.Load(k_4*224+124)), asfloat(genomes.Load(k_4*224+128)), asfloat(genomes.Load(k_4*224+132)), asfloat(genomes.Load(k_4*224+136)), asfloat(genomes.Load(k_4*224+140)), asfloat(genomes.Load(k_4*224+144)), asfloat(genomes.Load(k_4*224+148)), asfloat(genomes.Load(k_4*224+152)), asuint(genomes.Load(k_4*224+156)), asuint(genomes.Load(k_4*224+160)), asuint(genomes.Load(k_4*224+164)), asfloat(genomes.Load(k_4*224+168)), asuint(genomes.Load(k_4*224+172)), asfloat(genomes.Load(k_4*224+176)), asfloat(genomes.Load(k_4*224+180)), asfloat(genomes.Load(k_4*224+184)), asfloat(genomes.Load(k_4*224+188)), asfloat(genomes.Load4(k_4*224+192)), asfloat(genomes.Load4(k_4*224+208)));
    float e = (p_2.energy / g_5.reproE);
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
        const float _e62 = thermoOf(g_5);
        if ((it.w != NONE)) {
            local_3 = (it.w != it.z);
        } else {
            local_3 = false;
        }
        bool _e78 = local_3;
        float warmth = (_e61 + ((4.0 * _e62) * (1.0 + (0.5 * (float((it.z != NONE)) + float(_e78))))));
        const Thermal _e91 = thermalState(g_5, warmth, 0.25, 1.25, 0.5, 0.6);
        uint _e98 = view.stateMode;
        return ((_e98 == 5u) ? _e91.torpid : (_e91.x > 0.3));
    }
    return (p_2.age > (0.8 * g_5.lifespan));
}

float2 wrapd(float2 d)
{
    float2 _e3 = view.world;
    float2 _e6 = view.world;
    return (d - (_e3 * round((d / _e6))));
}

float4 toClip(float2 px)
{
    float _e5 = view.res.x;
    float _e14 = view.res.y;
    return float4((px.x / (_e5 * 0.5)), (-(px.y) / (_e14 * 0.5)), 0.0, 1.0);
}

float detailLOD(float radius)
{
    uint _e6 = view.detail;
    return (smoothstep(2.8, 6.0, radius) * float(_e6));
}

float bondLOD(float radius_1)
{
    uint _e6 = view.detail;
    return (smoothstep(6.0, 30.0, radius_1) * float(_e6));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

uint choosePlan(Genome g_3, uint role)
{
    bool local_4 = (bool)0;

    uint gene = naga_mod((naga_f2u32(g_3.shape) + (role * 5u)), 12u);
    const float _e14 = renderHash((g_3.serial ^ g_3.sig[0].x));
    if ((_e14 > 0.28)) {
        return gene;
    }
    if ((g_3.calcify > 0.55)) {
        return ((naga_mod(gene, 2u) == 0u) ? 4u : 7u);
    }
    if ((g_3.adhesion > 0.7)) {
        return ((naga_mod(gene, 2u) == 0u) ? 3u : 10u);
    }
    if ((g_3.advect < 0.18)) {
        local_4 = (g_3.swim < 0.25);
    } else {
        local_4 = false;
    }
    bool _e46 = local_4;
    if (_e46) {
        return 9u;
    }
    if ((g_3.photo > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 11u : 3u);
    }
    if ((g_3.dFlesh > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 2u : 1u);
    }
    if ((g_3.swim > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 6u : 5u);
    }
    return gene;
}

bool bondTail(uint k_1, uint info_2)
{
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;

    uint _e6 = asuint(genomes.Load(0+48+k_1*224));
    if ((_e6 < 2147483648u)) {
        float _e14 = asfloat(genomes.Load(176+k_1*224));
        local_5 = (_e14 > 0.15);
    } else {
        local_5 = false;
    }
    bool _e18 = local_5;
    if (_e18) {
        float _e25 = asfloat(genomes.Load(0+208+k_1*224));
        local_6 = (_e25 > 0.0);
    } else {
        local_6 = false;
    }
    bool _e29 = local_6;
    if (_e29) {
        const uint _e32 = orderOf(info_2);
        local_7 = (_e32 == 2u);
    } else {
        local_7 = false;
    }
    bool _e36 = local_7;
    return _e36;
}

uint bondKindOf(uint kp, uint kq, uint infoP, uint infoQ)
{
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;
    uint m = (uint)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    uint k_2 = (uint)0;

    float _e7 = asfloat(genomes.Load(176+kp*224));
    float _e11 = asfloat(genomes.Load(176+kq*224));
    float _e15 = view.tightFrom;
    float _e19 = view.tightSpan;
    float tight = ((min(_e7, _e11) - _e15) / _e19);
    if ((tight > 0.9)) {
        return BOND_WALL;
    }
    uint _e28 = asuint(genomes.Load(0+48+kp*224));
    if (!((_e28 >= 2147483648u))) {
        const bool _e34 = bondTail(kp, infoP);
        local_8 = _e34;
    } else {
        local_8 = true;
    }
    bool _e36 = local_8;
    if (!(_e36)) {
        const bool _e40 = bondTail(kq, infoQ);
        local_9 = _e40;
    } else {
        local_9 = true;
    }
    bool _e42 = local_9;
    if (_e42) {
        float _e49 = asfloat(genomes.Load(0+192+kp*224));
        return ((_e49 > 0.0) ? BOND_STALK : BOND_HYPHA);
    }
    m = ((tight > 0.25) ? 2u : 0u);
    Genome _e61 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(kp*224+0+0)), asuint(genomes.Load4(kp*224+0+16)), asuint(genomes.Load4(kp*224+0+32))), asuint(genomes.Load4(kp*224+48)), asfloat(genomes.Load(kp*224+64)), asfloat(genomes.Load(kp*224+68)), asfloat(genomes.Load(kp*224+72)), asfloat(genomes.Load(kp*224+76)), asfloat(genomes.Load(kp*224+80)), asfloat(genomes.Load(kp*224+84)), asfloat(genomes.Load(kp*224+88)), asfloat(genomes.Load(kp*224+92)), asfloat(genomes.Load(kp*224+96)), asfloat(genomes.Load(kp*224+100)), asfloat(genomes.Load(kp*224+104)), asfloat(genomes.Load(kp*224+108)), asfloat(genomes.Load(kp*224+112)), asfloat(genomes.Load(kp*224+116)), asfloat(genomes.Load(kp*224+120)), asfloat(genomes.Load(kp*224+124)), asfloat(genomes.Load(kp*224+128)), asfloat(genomes.Load(kp*224+132)), asfloat(genomes.Load(kp*224+136)), asfloat(genomes.Load(kp*224+140)), asfloat(genomes.Load(kp*224+144)), asfloat(genomes.Load(kp*224+148)), asfloat(genomes.Load(kp*224+152)), asuint(genomes.Load(kp*224+156)), asuint(genomes.Load(kp*224+160)), asuint(genomes.Load(kp*224+164)), asfloat(genomes.Load(kp*224+168)), asuint(genomes.Load(kp*224+172)), asfloat(genomes.Load(kp*224+176)), asfloat(genomes.Load(kp*224+180)), asfloat(genomes.Load(kp*224+184)), asfloat(genomes.Load(kp*224+188)), asfloat(genomes.Load4(kp*224+192)), asfloat(genomes.Load4(kp*224+208)));
    const uint _e63 = choosePlan(_e61, 0u);
    if (!((_e63 == 3u))) {
        local_10 = (_e63 == 5u);
    } else {
        local_10 = true;
    }
    bool _e72 = local_10;
    if (!(_e72)) {
        local_11 = (_e63 == 6u);
    } else {
        local_11 = true;
    }
    bool _e79 = local_11;
    if (_e79) {
        uint _e80 = m;
        m = (_e80 | 8u);
    }
    float _e86 = asfloat(genomes.Load(152+kp*224));
    bool producer = (_e86 > 0.55);
    Genome _e91 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(kp*224+0+0)), asuint(genomes.Load4(kp*224+0+16)), asuint(genomes.Load4(kp*224+0+32))), asuint(genomes.Load4(kp*224+48)), asfloat(genomes.Load(kp*224+64)), asfloat(genomes.Load(kp*224+68)), asfloat(genomes.Load(kp*224+72)), asfloat(genomes.Load(kp*224+76)), asfloat(genomes.Load(kp*224+80)), asfloat(genomes.Load(kp*224+84)), asfloat(genomes.Load(kp*224+88)), asfloat(genomes.Load(kp*224+92)), asfloat(genomes.Load(kp*224+96)), asfloat(genomes.Load(kp*224+100)), asfloat(genomes.Load(kp*224+104)), asfloat(genomes.Load(kp*224+108)), asfloat(genomes.Load(kp*224+112)), asfloat(genomes.Load(kp*224+116)), asfloat(genomes.Load(kp*224+120)), asfloat(genomes.Load(kp*224+124)), asfloat(genomes.Load(kp*224+128)), asfloat(genomes.Load(kp*224+132)), asfloat(genomes.Load(kp*224+136)), asfloat(genomes.Load(kp*224+140)), asfloat(genomes.Load(kp*224+144)), asfloat(genomes.Load(kp*224+148)), asfloat(genomes.Load(kp*224+152)), asuint(genomes.Load(kp*224+156)), asuint(genomes.Load(kp*224+160)), asuint(genomes.Load(kp*224+164)), asfloat(genomes.Load(kp*224+168)), asuint(genomes.Load(kp*224+172)), asfloat(genomes.Load(kp*224+176)), asfloat(genomes.Load(kp*224+180)), asfloat(genomes.Load(kp*224+184)), asfloat(genomes.Load(kp*224+188)), asfloat(genomes.Load4(kp*224+192)), asfloat(genomes.Load4(kp*224+208)));
    const bool _e92 = sheathOf(_e91);
    if (_e92) {
        return BOND_JELLY;
    }
    if ((tight <= 0.5)) {
        float _e99 = asfloat(genomes.Load(180+kp*224));
        if ((_e99 > 0.3)) {
            uint _e102 = m;
            m = (_e102 | 4u);
        }
        if (!(producer)) {
            uint _e106 = m;
            m = (_e106 | 64u);
        }
    }
    uint _e109 = m;
    if ((_e109 == 0u)) {
        return BOND_BRIDGE;
    }
    uint _e116 = asuint(genomes.Load(164+kp*224));
    const uint _e119 = pcgHash((_e116 ^ 1540483477u));
    uint _e120 = m;
    k_2 = naga_mod(_e119, countbits(_e120));
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init) {
            uint _e133 = k_2;
            k_2 = (_e133 - 1u);
        }
        loop_init = false;
        uint _e124 = k_2;
        if ((_e124 > 0u)) {
        } else {
            break;
        }
        {
            uint _e127 = m;
            uint _e128 = m;
            m = (_e127 & (_e128 - 1u));
        }
    }
    uint _e135 = m;
    return firstbitlow(_e135);
}

uint bondSp(uint k_3)
{
    uint _e5 = asuint(focus.Load((65568u + k_3)*4));
    return _e5;
}

uint bondKind(Particle p_3, Particle q)
{
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;

    float _e4 = view.bond;
    if ((_e4 >= 0.0)) {
        float _e9 = view.bond;
        return min(naga_f2u32(_e9), 7u);
    }
    if ((p_3.kind != q.kind)) {
        const uint _e20 = bondKindOf(p_3.kind, q.kind, p_3.info, q.info);
        return _e20;
    }
    const uint _e22 = bondSp(p_3.kind);
    uint own = (_e22 & 255u);
    if ((own != BOND_WALL)) {
        local_12 = ((_e22 & 256u) != 0u);
    } else {
        local_12 = false;
    }
    bool _e34 = local_12;
    if (_e34) {
        const uint _e38 = orderOf(p_3.info);
        if (!((_e38 == 2u))) {
            const uint _e45 = orderOf(q.info);
            local_14 = (_e45 == 2u);
        } else {
            local_14 = true;
        }
        bool _e49 = local_14;
        local_13 = _e49;
    } else {
        local_13 = false;
    }
    bool _e51 = local_13;
    if (_e51) {
        return ((_e22 >> 9u) & 7u);
    }
    return own;
}

float3 bondGlass(float3 c)
{
    return (float3(0.9, 1.01, 1.19) * dot(c, float3(0.2126, 0.7152, 0.0722)));
}

float3 bondFarThread(float3 col, float strength)
{
    const float3 _e2 = bondGlass(col);
    return (_e2 * (0.147 / (0.35 + (0.65 * strength))));
}

float3 padGel(float3 col_1)
{
    return (float3(1.0, 0.97, 0.92) * dot(col_1, float3(0.2126, 0.7152, 0.0722)));
}

float3 bondFarPad(float3 col_2, float strength_1)
{
    const float3 _e2 = padGel(col_2);
    return (_e2 * 0.08);
}

float3 bondFarHypha(float3 col_3, float strength_2)
{
    const float3 _e2 = bondGlass(col_3);
    return (lerp(_e2, col_3, 0.2) * 0.4);
}

float3 bondFarStalk(float3 col_4, float strength_3)
{
    const float3 _e2 = bondGlass(col_4);
    return (_e2 * 0.45);
}

float netLOD()
{
    float _e2 = view.pointSize;
    uint _e8 = view.detail;
    return (smoothstep(6.0, 14.0, _e2) * float(_e8));
}

float3 netWhite(float3 c_1)
{
    float l = dot(c_1, float3(0.2126, 0.7152, 0.0722));
    return lerp(((l * 1.1)).xxx, c_1, 0.3);
}

float3 bondFarNet(float3 col_5, float strength_4)
{
    float hand = 1.0;

    float _e6 = view.pointSize;
    if ((_e6 > 6.0)) {
        const float _e9 = netLOD();
        float _e14 = view.pointSize;
        const float _e15 = bondLOD(_e14);
        hand = ((1.0 - _e9) / max((1.0 - _e15), 0.001));
    }
    const float3 _e21 = netWhite(col_5);
    float _e22 = hand;
    return (_e21 * (0.5 * _e22));
}

float3 bridgeTint(float3 col_6)
{
    return lerp((dot(col_6, float3(0.2126, 0.7152, 0.0722))).xxx, col_6, 0.6);
}

float3 bondFarBridge(float3 col_7, float strength_5)
{
    const float3 _e2 = bridgeTint(col_7);
    return (_e2 * 0.3);
}

float3 bondFar(uint kind, float3 col_8, float strength_6)
{
    switch(kind) {
        case 2u: {
            const float3 _e3 = bondFarThread(col_8, strength_6);
            return _e3;
        }
        case 3u: {
            const float3 _e4 = bondFarPad(col_8, strength_6);
            return _e4;
        }
        case 4u: {
            const float3 _e5 = bondFarHypha(col_8, strength_6);
            return _e5;
        }
        case 5u: {
            const float3 _e6 = bondFarStalk(col_8, strength_6);
            return _e6;
        }
        case 6u: {
            const float3 _e7 = bondFarNet(col_8, strength_6);
            return _e7;
        }
        default: {
            const float3 _e8 = bondFarBridge(col_8, strength_6);
            return _e8;
        }
    }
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

VertexOutput_vsLine vsLine(uint vi : SV_VertexID, uint ii : SV_InstanceID)
{
    LO o = (LO)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;

    o.pos = float4(2.0, 2.0, 0.0, 1.0);
    o.col = (0.0).xxx;
    const uint _e12 = livingAt(ii);
    if ((_e12 == 4294967295u)) {
        LO _e15 = o;
        const LO lo_1 = _e15;
        const VertexOutput_vsLine lo_1_ = { lo_1.col, lo_1.pos };
        return lo_1_;
    }
    uint4 it_1 = asuint(intent.Load4(_e12*16));
    uint n = (((vi >> 1u) == 1u) ? it_1.w : it_1.z);
    if ((n == 4294967295u)) {
        LO _e28 = o;
        const LO lo_2 = _e28;
        const VertexOutput_vsLine lo_2_ = { lo_2.col, lo_2.pos };
        return lo_2_;
    }
    Particle p_4 = ConstructParticle(asfloat(parts.Load2(_e12*40+0)), asfloat(parts.Load2(_e12*40+8)), asuint(parts.Load(_e12*40+16)), asfloat(parts.Load(_e12*40+20)), asfloat(parts.Load(_e12*40+24)), asuint(parts.Load(_e12*40+28)), asuint(parts.Load(_e12*40+32)), asuint(parts.Load(_e12*40+36)));
    float2 _e35 = view.cam;
    const float2 _e37 = wrapd((p_4.pos - _e35));
    float _e40 = view.ppu;
    float2 bp = (_e37 * _e40);
    float _e47 = view.res.x;
    if (!((abs(bp.x) > ((_e47 * 0.5) + 60.0)))) {
        float _e61 = view.res.y;
        local = (abs(bp.y) > ((_e61 * 0.5) + 60.0));
    } else {
        local = true;
    }
    bool _e68 = local;
    if (_e68) {
        LO _e69 = o;
        const LO lo_3 = _e69;
        const VertexOutput_vsLine lo_3_ = { lo_3.col, lo_3.pos };
        return lo_3_;
    }
    Particle q_1 = ConstructParticle(asfloat(parts.Load2(n*40+0)), asfloat(parts.Load2(n*40+8)), asuint(parts.Load(n*40+16)), asfloat(parts.Load(n*40+20)), asfloat(parts.Load(n*40+24)), asuint(parts.Load(n*40+28)), asuint(parts.Load(n*40+32)), asuint(parts.Load(n*40+36)));
    if (!((p_4.kind < FIRST_LIFE))) {
        local_1 = (q_1.kind < FIRST_LIFE);
    } else {
        local_1 = true;
    }
    bool _e83 = local_1;
    if (_e83) {
        LO _e84 = o;
        const LO lo_4 = _e84;
        const VertexOutput_vsLine lo_4_ = { lo_4.col, lo_4.pos };
        return lo_4_;
    }
    const uint _e85 = bondKind(p_4, q_1);
    if ((_e85 == BOND_JELLY)) {
        LO _e88 = o;
        const LO lo_5 = _e88;
        const VertexOutput_vsLine lo_5_ = { lo_5.col, lo_5.pos };
        return lo_5_;
    }
    const float2 _e92 = wrapd((q_1.pos - p_4.pos));
    float _e96 = view.linkR;
    float t_2 = clamp((1.0 - (length(_e92) / _e96)), 0.0, 1.0);
    bool isEnd = ((vi & 1u) == 1u);
    float _e114 = view.ppu;
    const float4 _e116 = toClip(((_e37 + (isEnd ? _e92 : (0.0).xx)) * _e114));
    o.pos = _e116;
    float _e119 = view.mute;
    const bool _e120 = focusPass(p_4, _e12);
    float fade = (_e120 ? 1.0 : _e119);
    uint _e126 = (isEnd ? q_1.col : p_4.col);
    const float3 _e129 = bondFar(_e85, (float4(_e126 & 0xFF, _e126 >> 8 & 0xFF, _e126 >> 16 & 0xFF, _e126 >> 24) / 255.0).xyz, t_2);
    float _e136 = view.lineGain;
    o.col = (_e129 * (((0.35 + (0.65 * t_2)) * _e136) * fade));
    float _e142 = view.pointSize;
    if ((_e142 > 6.0)) {
        float3 _e146 = o.col;
        float _e149 = view.pointSize;
        const float _e150 = bondLOD(_e149);
        o.col = (_e146 * (1.0 - _e150));
    }
    if ((_e85 == BOND_WALL)) {
        float3 _e157 = o.col;
        float _e160 = view.pointSize;
        const float _e161 = detailLOD(_e160);
        o.col = (_e157 * (1.0 - _e161));
    }
    LO _e165 = o;
    const LO lo_6 = _e165;
    const VertexOutput_vsLine lo_6_ = { lo_6.col, lo_6.pos };
    return lo_6_;
}
