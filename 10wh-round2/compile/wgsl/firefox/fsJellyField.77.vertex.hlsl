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

struct Sway {
    uint id;
    uint vel;
    uint bend;
    float time;
    uint squash;
    uint rate;
    uint face;
    float pack;
    uint look;
    float simT;
    uint fed;
    uint shift;
    uint ev;
    uint sleep;
    float2 anchor;
    uint rawVel;
    uint faceW;
    uint bend2_;
    uint pear;
    uint pearV;
    uint visOff;
    uint visVel;
    uint mealCol;
    uint actInfo;
    uint actTime;
    float2 actTarget;
    uint ease;
    int _end_pad_0;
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

struct JF {
    float4 pos : SV_Position;
    float2 off : LOC0;
    nointerpolation float4 tri : LOC1;
    nointerpolation float fade : LOC2;
    nointerpolation float hole : LOC3;
    nointerpolation float amp : LOC4;
    nointerpolation float2 fx : LOC5;
    nointerpolation float2 disp : LOC6;
};

static const uint MAXK = 1024u;
static const uint FIRST_LIFE = 5u;
static const uint CYST = 14u;
static const uint NONE = 4294967295u;
static const uint JELLY_TORN = 1073741824u;
static const uint JELLY_PIERCED = 2147483648u;
static const uint TEAR_FAST = 24u;
static const uint TEAR_GONE = 59u;
static const uint TEAR_HEAL = 138u;
static const uint TEAR_HEALED = 158u;
static const uint BOND_WALL = 0u;
static const uint BOND_BRIDGE = 1u;
static const uint BOND_THREAD = 2u;
static const uint BOND_PAD = 3u;
static const uint BOND_HYPHA = 4u;
static const uint BOND_STALK = 5u;
static const uint BOND_NET = 6u;
static const uint BOND_JELLY = 7u;
static const uint JELLY_SP_PIERCE = 4096u;
static const uint NEEDLE_II = 2147483647u;
static const bool JELLY_FX = false;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
ByteAddressBuffer intent : register(t3);
ByteAddressBuffer livingList : register(t4);
ByteAddressBuffer focus : register(t5);
ByteAddressBuffer bondsIn : register(t6);
ByteAddressBuffer sway : register(t9);
ByteAddressBuffer heatField : register(t11);
ByteAddressBuffer segs : register(t12);

struct VertexOutput_vsJellyField {
    float2 off : LOC0;
    nointerpolation float4 tri : LOC1;
    nointerpolation float fade : LOC2;
    nointerpolation float hole : LOC3;
    nointerpolation float amp : LOC4;
    nointerpolation float2 fx : LOC5;
    nointerpolation float2 disp : LOC6;
    float4 pos : SV_Position;
};

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
}

float tearRate(uint c)
{
    return ((c < TEAR_FAST) ? 8.0 : 2.0);
}

float tearSecs(uint c_1, float frac_)
{
    return ((c_1 < TEAR_FAST) ? ((float(c_1) + frac_) / 8.0) : (3.0 + (((float(c_1) - 24.0) + frac_) / 2.0)));
}

uint genOf(uint info_1)
{
    return ((info_1 >> 16u) & 255u);
}

float jellyAmp(uint info_2, float secs)
{
    if (((info_2 & JELLY_TORN) == 0u)) {
        return 1.0;
    }
    const uint _e7 = genOf(info_2);
    return ((_e7 >= TEAR_HEAL) ? smoothstep(138.0, 158.0, float(_e7)) : (1.0 - smoothstep(0.3, 20.3, secs)));
}

bool sheathOf(Genome g)
{
    bool local_13 = (bool)0;

    if ((g.photo > 0.55)) {
        local_13 = (g.tail.w >= 0.5);
    } else {
        local_13 = false;
    }
    bool _e11 = local_13;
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

uint orderOf(uint info_3)
{
    return (info_3 >> 30u);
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

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint swaySlot2_(uint id_1, uint n)
{
    uint a = naga_mod(id_1, n);
    uint b_1 = naga_mod((((id_1 ^ (id_1 >> 16u)) * 73244475u) ^ 2654435769u), n);
    return ((b_1 == a) ? naga_mod((a + 1u), n) : b_1);
}

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

Sway ConstructSway(uint arg0, uint arg1, uint arg2, float arg3, uint arg4, uint arg5, uint arg6, float arg7, uint arg8, float arg9, uint arg10, uint arg11, uint arg12, uint arg13, float2 arg14, uint arg15, uint arg16, uint arg17, uint arg18, uint arg19, uint arg20, uint arg21, uint arg22, uint arg23, uint arg24, float2 arg25, uint arg26) {
    Sway ret = (Sway)0;
    ret.id = arg0;
    ret.vel = arg1;
    ret.bend = arg2;
    ret.time = arg3;
    ret.squash = arg4;
    ret.rate = arg5;
    ret.face = arg6;
    ret.pack = arg7;
    ret.look = arg8;
    ret.simT = arg9;
    ret.fed = arg10;
    ret.shift = arg11;
    ret.ev = arg12;
    ret.sleep = arg13;
    ret.anchor = arg14;
    ret.rawVel = arg15;
    ret.faceW = arg16;
    ret.bend2_ = arg17;
    ret.pear = arg18;
    ret.pearV = arg19;
    ret.visOff = arg20;
    ret.visVel = arg21;
    ret.mealCol = arg22;
    ret.actInfo = arg23;
    ret.actTime = arg24;
    ret.actTarget = arg25;
    ret.ease = arg26;
    return ret;
}

Sway swayAt(uint id_2)
{
    uint n_1 = ((NagaBufferLength(sway) - 0) / 120);
    Sway st = ConstructSway(asuint(sway.Load(naga_mod(id_2, n_1)*120+0)), asuint(sway.Load(naga_mod(id_2, n_1)*120+4)), asuint(sway.Load(naga_mod(id_2, n_1)*120+8)), asfloat(sway.Load(naga_mod(id_2, n_1)*120+12)), asuint(sway.Load(naga_mod(id_2, n_1)*120+16)), asuint(sway.Load(naga_mod(id_2, n_1)*120+20)), asuint(sway.Load(naga_mod(id_2, n_1)*120+24)), asfloat(sway.Load(naga_mod(id_2, n_1)*120+28)), asuint(sway.Load(naga_mod(id_2, n_1)*120+32)), asfloat(sway.Load(naga_mod(id_2, n_1)*120+36)), asuint(sway.Load(naga_mod(id_2, n_1)*120+40)), asuint(sway.Load(naga_mod(id_2, n_1)*120+44)), asuint(sway.Load(naga_mod(id_2, n_1)*120+48)), asuint(sway.Load(naga_mod(id_2, n_1)*120+52)), asfloat(sway.Load2(naga_mod(id_2, n_1)*120+56)), asuint(sway.Load(naga_mod(id_2, n_1)*120+64)), asuint(sway.Load(naga_mod(id_2, n_1)*120+68)), asuint(sway.Load(naga_mod(id_2, n_1)*120+72)), asuint(sway.Load(naga_mod(id_2, n_1)*120+76)), asuint(sway.Load(naga_mod(id_2, n_1)*120+80)), asuint(sway.Load(naga_mod(id_2, n_1)*120+84)), asuint(sway.Load(naga_mod(id_2, n_1)*120+88)), asuint(sway.Load(naga_mod(id_2, n_1)*120+92)), asuint(sway.Load(naga_mod(id_2, n_1)*120+96)), asuint(sway.Load(naga_mod(id_2, n_1)*120+100)), asfloat(sway.Load2(naga_mod(id_2, n_1)*120+104)), asuint(sway.Load(naga_mod(id_2, n_1)*120+112)));
    if ((st.id == id_2)) {
        const Sway sway_1 = st;
        return sway_1;
    }
    const uint _e10 = swaySlot2_(id_2, n_1);
    Sway _e12 = ConstructSway(asuint(sway.Load(_e10*120+0)), asuint(sway.Load(_e10*120+4)), asuint(sway.Load(_e10*120+8)), asfloat(sway.Load(_e10*120+12)), asuint(sway.Load(_e10*120+16)), asuint(sway.Load(_e10*120+20)), asuint(sway.Load(_e10*120+24)), asfloat(sway.Load(_e10*120+28)), asuint(sway.Load(_e10*120+32)), asfloat(sway.Load(_e10*120+36)), asuint(sway.Load(_e10*120+40)), asuint(sway.Load(_e10*120+44)), asuint(sway.Load(_e10*120+48)), asuint(sway.Load(_e10*120+52)), asfloat(sway.Load2(_e10*120+56)), asuint(sway.Load(_e10*120+64)), asuint(sway.Load(_e10*120+68)), asuint(sway.Load(_e10*120+72)), asuint(sway.Load(_e10*120+76)), asuint(sway.Load(_e10*120+80)), asuint(sway.Load(_e10*120+84)), asuint(sway.Load(_e10*120+88)), asuint(sway.Load(_e10*120+92)), asuint(sway.Load(_e10*120+96)), asuint(sway.Load(_e10*120+100)), asfloat(sway.Load2(_e10*120+104)), asuint(sway.Load(_e10*120+112)));
    const Sway sway_2 = _e12;
    return sway_2;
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
    int2 i_3 = naga_f2i32(floor(u));
    float2 t_1 = (u - floor(u));
    int x0_ = naga_mod(asint(asuint(naga_mod(i_3.x, g_4.x)) + asuint(g_4.x)), g_4.x);
    int x1_ = naga_mod(asint(asuint(x0_) + asuint(int(1))), g_4.x);
    int y0_ = naga_mod(asint(asuint(naga_mod(i_3.y, g_4.y)) + asuint(g_4.y)), g_4.y);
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
    bool local_14 = (bool)0;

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
            local_14 = (it.w != it.z);
        } else {
            local_14 = false;
        }
        bool _e78 = local_14;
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

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

uint choosePlan(Genome g_3, uint role)
{
    bool local_15 = (bool)0;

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
        local_15 = (g_3.swim < 0.25);
    } else {
        local_15 = false;
    }
    bool _e46 = local_15;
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

bool bondTail(uint k_1, uint info_4)
{
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;

    uint _e6 = asuint(genomes.Load(0+48+k_1*224));
    if ((_e6 < 2147483648u)) {
        float _e14 = asfloat(genomes.Load(176+k_1*224));
        local_16 = (_e14 > 0.15);
    } else {
        local_16 = false;
    }
    bool _e18 = local_16;
    if (_e18) {
        float _e25 = asfloat(genomes.Load(0+208+k_1*224));
        local_17 = (_e25 > 0.0);
    } else {
        local_17 = false;
    }
    bool _e29 = local_17;
    if (_e29) {
        const uint _e32 = orderOf(info_4);
        local_18 = (_e32 == 2u);
    } else {
        local_18 = false;
    }
    bool _e36 = local_18;
    return _e36;
}

uint bondKindOf(uint kp, uint kq, uint infoP, uint infoQ)
{
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    uint m = (uint)0;
    bool local_21 = (bool)0;
    bool local_22 = (bool)0;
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
        local_19 = _e34;
    } else {
        local_19 = true;
    }
    bool _e36 = local_19;
    if (!(_e36)) {
        const bool _e40 = bondTail(kq, infoQ);
        local_20 = _e40;
    } else {
        local_20 = true;
    }
    bool _e42 = local_20;
    if (_e42) {
        float _e49 = asfloat(genomes.Load(0+192+kp*224));
        return ((_e49 > 0.0) ? BOND_STALK : BOND_HYPHA);
    }
    m = ((tight > 0.25) ? 2u : 0u);
    Genome _e61 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(kp*224+0+0)), asuint(genomes.Load4(kp*224+0+16)), asuint(genomes.Load4(kp*224+0+32))), asuint(genomes.Load4(kp*224+48)), asfloat(genomes.Load(kp*224+64)), asfloat(genomes.Load(kp*224+68)), asfloat(genomes.Load(kp*224+72)), asfloat(genomes.Load(kp*224+76)), asfloat(genomes.Load(kp*224+80)), asfloat(genomes.Load(kp*224+84)), asfloat(genomes.Load(kp*224+88)), asfloat(genomes.Load(kp*224+92)), asfloat(genomes.Load(kp*224+96)), asfloat(genomes.Load(kp*224+100)), asfloat(genomes.Load(kp*224+104)), asfloat(genomes.Load(kp*224+108)), asfloat(genomes.Load(kp*224+112)), asfloat(genomes.Load(kp*224+116)), asfloat(genomes.Load(kp*224+120)), asfloat(genomes.Load(kp*224+124)), asfloat(genomes.Load(kp*224+128)), asfloat(genomes.Load(kp*224+132)), asfloat(genomes.Load(kp*224+136)), asfloat(genomes.Load(kp*224+140)), asfloat(genomes.Load(kp*224+144)), asfloat(genomes.Load(kp*224+148)), asfloat(genomes.Load(kp*224+152)), asuint(genomes.Load(kp*224+156)), asuint(genomes.Load(kp*224+160)), asuint(genomes.Load(kp*224+164)), asfloat(genomes.Load(kp*224+168)), asuint(genomes.Load(kp*224+172)), asfloat(genomes.Load(kp*224+176)), asfloat(genomes.Load(kp*224+180)), asfloat(genomes.Load(kp*224+184)), asfloat(genomes.Load(kp*224+188)), asfloat(genomes.Load4(kp*224+192)), asfloat(genomes.Load4(kp*224+208)));
    const uint _e63 = choosePlan(_e61, 0u);
    if (!((_e63 == 3u))) {
        local_21 = (_e63 == 5u);
    } else {
        local_21 = true;
    }
    bool _e72 = local_21;
    if (!(_e72)) {
        local_22 = (_e63 == 6u);
    } else {
        local_22 = true;
    }
    bool _e79 = local_22;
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
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;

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
        local_23 = ((_e22 & 256u) != 0u);
    } else {
        local_23 = false;
    }
    bool _e34 = local_23;
    if (_e34) {
        const uint _e38 = orderOf(p_3.info);
        if (!((_e38 == 2u))) {
            const uint _e45 = orderOf(q.info);
            local_25 = (_e45 == 2u);
        } else {
            local_25 = true;
        }
        bool _e49 = local_25;
        local_24 = _e49;
    } else {
        local_24 = false;
    }
    bool _e51 = local_24;
    if (_e51) {
        return ((_e22 >> 9u) & 7u);
    }
    return own;
}

float tearDrawn(uint info_5)
{
    const uint _e1 = genOf(info_5);
    float _e4 = view.simT;
    const float _e5 = tearRate(_e1);
    const float _e8 = tearSecs(_e1, frac((_e4 * _e5)));
    float _e11 = view.shownLag;
    return (_e8 + _e11);
}

JF jellyHoleQuad(float2 at, Particle p_4, uint i, uint vi_1, float r)
{
    JF o_1 = (JF)0;

    o_1.pos = float4(2.0, 2.0, 0.0, 1.0);
    float2 _e14 = view.cam;
    const float2 _e16 = wrapd((at - _e14));
    float2 _e22 = view.res;
    float _e27 = view.ppu;
    if (any(((abs(_e16) - (r).xx) > ((_e22 * 0.5) / (_e27).xx)))) {
        JF _e32 = o_1;
        const JF jf = _e32;
        return jf;
    }
    o_1.off = ((uint2((vi_1 & 1u), (vi_1 >> 1u)) == (1u).xx) ? (r).xx : (-(r)).xx);
    float2 _e48 = o_1.off;
    float _e52 = view.ppu;
    const float4 _e54 = toClip(((_e16 + _e48) * _e52));
    o_1.pos = _e54;
    float _e58 = view.mute;
    const bool _e59 = focusPass(p_4, i);
    o_1.fade = (_e59 ? 1.0 : _e58);
    o_1.hole = r;
    JF _e63 = o_1;
    const JF jf_1 = _e63;
    return jf_1;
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

JF jellyHole(uint i_1, uint vi_2)
{
    JF o_2 = (JF)0;
    bool local_26 = (bool)0;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;

    o_2.pos = float4(2.0, 2.0, 0.0, 1.0);
    uint k_5 = asuint(parts.Load(16+i_1*40));
    if (!((k_5 < FIRST_LIFE))) {
        local_26 = (k_5 >= MAXK);
    } else {
        local_26 = true;
    }
    bool _e21 = local_26;
    if (!(_e21)) {
        const uint _e25 = bondSp(k_5);
        local_27 = ((_e25 & JELLY_SP_PIERCE) == 0u);
    } else {
        local_27 = true;
    }
    bool _e31 = local_27;
    if (_e31) {
        JF _e32 = o_2;
        const JF jf_2 = _e32;
        return jf_2;
    }
    Particle p_6 = ConstructParticle(asfloat(parts.Load2(i_1*40+0)), asfloat(parts.Load2(i_1*40+8)), asuint(parts.Load(i_1*40+16)), asfloat(parts.Load(i_1*40+20)), asfloat(parts.Load(i_1*40+24)), asuint(parts.Load(i_1*40+28)), asuint(parts.Load(i_1*40+32)), asuint(parts.Load(i_1*40+36)));
    Genome g_6 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_5*224+0+0)), asuint(genomes.Load4(k_5*224+0+16)), asuint(genomes.Load4(k_5*224+0+32))), asuint(genomes.Load4(k_5*224+48)), asfloat(genomes.Load(k_5*224+64)), asfloat(genomes.Load(k_5*224+68)), asfloat(genomes.Load(k_5*224+72)), asfloat(genomes.Load(k_5*224+76)), asfloat(genomes.Load(k_5*224+80)), asfloat(genomes.Load(k_5*224+84)), asfloat(genomes.Load(k_5*224+88)), asfloat(genomes.Load(k_5*224+92)), asfloat(genomes.Load(k_5*224+96)), asfloat(genomes.Load(k_5*224+100)), asfloat(genomes.Load(k_5*224+104)), asfloat(genomes.Load(k_5*224+108)), asfloat(genomes.Load(k_5*224+112)), asfloat(genomes.Load(k_5*224+116)), asfloat(genomes.Load(k_5*224+120)), asfloat(genomes.Load(k_5*224+124)), asfloat(genomes.Load(k_5*224+128)), asfloat(genomes.Load(k_5*224+132)), asfloat(genomes.Load(k_5*224+136)), asfloat(genomes.Load(k_5*224+140)), asfloat(genomes.Load(k_5*224+144)), asfloat(genomes.Load(k_5*224+148)), asfloat(genomes.Load(k_5*224+152)), asuint(genomes.Load(k_5*224+156)), asuint(genomes.Load(k_5*224+160)), asuint(genomes.Load(k_5*224+164)), asfloat(genomes.Load(k_5*224+168)), asuint(genomes.Load(k_5*224+172)), asfloat(genomes.Load(k_5*224+176)), asfloat(genomes.Load(k_5*224+180)), asfloat(genomes.Load(k_5*224+184)), asfloat(genomes.Load(k_5*224+188)), asfloat(genomes.Load4(k_5*224+192)), asfloat(genomes.Load4(k_5*224+208)));
    if (!((p_6.energy >= (((g_6.reproE + (1.3 * g_6.size)) + max(0.0, (((60.0 * g_6.metab) / g_6.share) - g_6.reproE))) * 1.0)))) {
        local_28 = ((p_6.info & 15u) == CYST);
    } else {
        local_28 = true;
    }
    bool _e67 = local_28;
    if (_e67) {
        JF _e68 = o_2;
        const JF jf_3 = _e68;
        return jf_3;
    }
    const JF _e73 = jellyHoleQuad(p_6.pos, p_6, i_1, vi_2, (0.255 * g_6.size));
    const JF jf_4 = _e73;
    return jf_4;
}

uint2 jellyPartners(uint i_2)
{
    bool local_29 = (bool)0;
    uint2 m_1 = (4294967295u).xx;
    uint c_2 = 0u;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;

    uint4 it_1 = asuint(intent.Load4(i_2*16));
    if (!((it_1.z != NONE))) {
        local_29 = (it_1.w != NONE);
    } else {
        local_29 = true;
    }
    bool _e14 = local_29;
    if (_e14) {
        return ((it_1.z == NONE) ? it_1.wz : it_1.zw);
    }
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e77 = c_2;
            c_2 = (_e77 + 1u);
        }
        loop_init_1 = false;
        uint _e26 = c_2;
        uint _e31 = asuint(bondsIn.Load((i_2 * 5u)*4));
        if ((_e26 < min(_e31, 4u))) {
        } else {
            break;
        }
        {
            uint _e40 = c_2;
            uint n_2 = asuint(bondsIn.Load((((i_2 * 5u) + 1u) + _e40)*4));
            if (!((n_2 >= ((NagaBufferLength(parts) - 0) / 40)))) {
                uint _e51 = m_1.y;
                local_30 = (n_2 >= _e51);
            } else {
                local_30 = true;
            }
            bool _e54 = local_30;
            if (_e54) {
                continue;
            }
            uint4 back = asuint(intent.Load4(n_2*16));
            if ((back.z != i_2)) {
                local_31 = (back.w != i_2);
            } else {
                local_31 = false;
            }
            bool _e65 = local_31;
            if (_e65) {
                continue;
            }
            uint _e67 = m_1.x;
            uint _e70 = m_1.x;
            uint _e73 = m_1.x;
            m_1 = ((n_2 < _e73) ? uint2(n_2, _e70) : uint2(_e67, n_2));
        }
    }
    uint2 _e79 = m_1;
    return _e79;
}

float2 jellyAnchor(Particle p_5)
{
    bool local_32 = (bool)0;

    const Sway _e2 = swayAt(p_5.id);
    if ((_e2.id == p_5.id)) {
        local_32 = (_e2.anchor.x >= 0.0);
    } else {
        local_32 = false;
    }
    bool _e15 = local_32;
    float2 at_1 = (_e15 ? _e2.anchor : p_5.pos);
    const float _e18 = renderHash(p_5.id);
    float h_1 = (_e18 * 6.2831855);
    float _e23 = view.simT;
    float _e30 = view.simT;
    return (at_1 + (0.012 * float2(sin(((_e23 * 0.9) + h_1)), cos(((_e30 * 0.7) + (1.3 * h_1))))));
}

JF jellyFluid(uint vi_3, uint ii_3)
{
    JF o_3 = (JF)0;
    bool local_33 = (bool)0;
    bool local_34 = (bool)0;
    bool local_35 = (bool)0;
    bool local_36 = (bool)0;
    bool local_37 = (bool)0;

    o_3.pos = float4(2.0, 2.0, 0.0, 1.0);
    float _e11 = view.bond;
    if ((_e11 >= 0.0)) {
        JF _e14 = o_3;
        const JF jf_5 = _e14;
        return jf_5;
    }
    const uint _e15 = livingAt(ii_3);
    if ((_e15 == NONE)) {
        JF _e18 = o_3;
        const JF jf_6 = _e18;
        return jf_6;
    }
    Particle p_7 = ConstructParticle(asfloat(parts.Load2(_e15*40+0)), asfloat(parts.Load2(_e15*40+8)), asuint(parts.Load(_e15*40+16)), asfloat(parts.Load(_e15*40+20)), asfloat(parts.Load(_e15*40+24)), asuint(parts.Load(_e15*40+28)), asuint(parts.Load(_e15*40+32)), asuint(parts.Load(_e15*40+36)));
    if (!(((p_7.info & 3221225472u) != 3221225472u))) {
        local_33 = (p_7.kind < FIRST_LIFE);
    } else {
        local_33 = true;
    }
    bool _e34 = local_33;
    if (!(_e34)) {
        local_34 = (p_7.kind >= MAXK);
    } else {
        local_34 = true;
    }
    bool _e42 = local_34;
    if (!(_e42)) {
        const uint _e47 = genOf(p_7.info);
        local_35 = (_e47 >= TEAR_FAST);
    } else {
        local_35 = true;
    }
    bool _e51 = local_35;
    if (_e51) {
        JF _e52 = o_3;
        const JF jf_7 = _e52;
        return jf_7;
    }
    uint _e58 = asuint(genomes.Load(0+48+p_7.kind*224));
    if (!((_e58 >= 2147483648u))) {
        float _e66 = asfloat(genomes.Load(12+208+p_7.kind*224));
        local_36 = (_e66 < 0.5);
    } else {
        local_36 = true;
    }
    bool _e70 = local_36;
    if (!(_e70)) {
        float _e75 = asfloat(genomes.Load(152+p_7.kind*224));
        local_37 = (_e75 <= 0.55);
    } else {
        local_37 = true;
    }
    bool _e79 = local_37;
    if (_e79) {
        JF _e80 = o_3;
        const JF jf_8 = _e80;
        return jf_8;
    }
    const float _e82 = tearDrawn(p_7.info);
    float k_6 = (1.0 - smoothstep(0.15, 3.0, _e82));
    if ((k_6 <= 0.0)) {
        JF _e90 = o_3;
        const JF jf_9 = _e90;
        return jf_9;
    }
    float _e92 = asfloat(genomes.Load(124+p_7.kind*224));
    float r_1 = (((0.085 * _e92) * 1.8) * (1.0 + (2.5 * smoothstep(0.0, 3.0, _e82))));
    float s_1 = ((k_6 * smoothstep(0.0, 0.12, _e82)) * 1.6);
    const float2 _e111 = jellyAnchor(p_7);
    float2 _e114 = view.cam;
    const float2 _e116 = wrapd((_e111 - _e114));
    float2 _e122 = view.res;
    float _e127 = view.ppu;
    if (any(((abs(_e116) - (r_1).xx) > ((_e122 * 0.5) / (_e127).xx)))) {
        JF _e132 = o_3;
        const JF jf_10 = _e132;
        return jf_10;
    }
    o_3.off = ((uint2((vi_3 & 1u), (vi_3 >> 1u)) == (1u).xx) ? (r_1).xx : (-(r_1)).xx);
    float2 _e148 = o_3.off;
    float _e152 = view.ppu;
    const float4 _e154 = toClip(((_e116 + _e148) * _e152));
    o_3.pos = _e154;
    float _e158 = view.mute;
    const bool _e159 = focusPass(p_7, _e15);
    o_3.fade = (_e159 ? 1.0 : _e158);
    o_3.hole = r_1;
    o_3.fx = float2(s_1, 0.0);
    JF _e166 = o_3;
    const JF jf_11 = _e166;
    return jf_11;
}

float jellyRho(float size, uint info_6)
{
    const uint _e4 = roleOf(info_6);
    return ((((0.085 * size) * (1.0 - (0.12 * float(_e4)))) + 0.035) / 0.78);
}

float2 jellyReach(float2 d_1)
{
    float _e3 = view.linkR;
    return (d_1 * min(1.0, (_e3 / max(length(d_1), 1e-6))));
}

VertexOutput_vsJellyField vsJellyField(uint vi : SV_VertexID, uint ii : SV_InstanceID)
{
    JF o = (JF)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    JF h = (JF)0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    float2 b = (float2)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;

    o.pos = float4(2.0, 2.0, 0.0, 1.0);
    if (JELLY_FX) {
        const JF _e10 = jellyFluid(vi, ii);
        const JF jf_12 = _e10;
        const VertexOutput_vsJellyField jf_12_ = { jf_12.off, jf_12.tri, jf_12.fade, jf_12.hole, jf_12.amp, jf_12.fx, jf_12.disp, jf_12.pos };
        return jf_12_;
    }
    if ((ii == NEEDLE_II)) {
        float4 _e15 = view.needle;
        if (all((_e15.zw == (0.0).xx))) {
            JF _e21 = o;
            const JF jf_13 = _e21;
            const VertexOutput_vsJellyField jf_13_ = { jf_13.off, jf_13.tri, jf_13.fade, jf_13.hole, jf_13.amp, jf_13.fx, jf_13.disp, jf_13.pos };
            return jf_13_;
        }
        float4 _e24 = view.needle;
        float2 _e28 = view.cam;
        const float2 _e30 = wrapd((_e24.xy - _e28));
        o.off = ((uint2((vi & 1u), (vi >> 1u)) == (1u).xx) ? (0.16).xx : (-0.16).xx);
        float2 _e47 = o.off;
        float _e51 = view.ppu;
        const float4 _e53 = toClip(((_e30 + _e47) * _e51));
        o.pos = _e53;
        o.fade = 1.0;
        o.hole = 0.16;
        o.amp = 4.0;
        JF _e60 = o;
        const JF jf_14 = _e60;
        const VertexOutput_vsJellyField jf_14_ = { jf_14.off, jf_14.tri, jf_14.fade, jf_14.hole, jf_14.amp, jf_14.fx, jf_14.disp, jf_14.pos };
        return jf_14_;
    }
    const uint _e61 = livingAt(ii);
    if ((_e61 == NONE)) {
        JF _e64 = o;
        const JF jf_15 = _e64;
        const VertexOutput_vsJellyField jf_15_ = { jf_15.off, jf_15.tri, jf_15.fade, jf_15.hole, jf_15.amp, jf_15.fx, jf_15.disp, jf_15.pos };
        return jf_15_;
    }
    const uint2 _e65 = jellyPartners(_e61);
    uint n_3 = _e65.x;
    uint pi = asuint(parts.Load(36+_e61*40));
    float _e73 = view.bond;
    if ((_e73 < 0.0)) {
        local = ((pi & JELLY_TORN) != 0u);
    } else {
        local = false;
    }
    bool _e83 = local;
    if (_e83) {
        const uint _e86 = genOf(pi);
        local_1 = (_e86 < TEAR_HEAL);
    } else {
        local_1 = false;
    }
    bool _e90 = local_1;
    if (_e90) {
        uint _e96 = asuint(parts.Load(16+_e61*40));
        local_2 = (_e96 >= FIRST_LIFE);
    } else {
        local_2 = false;
    }
    bool _e100 = local_2;
    if (_e100) {
        uint _e106 = asuint(parts.Load(16+_e61*40));
        local_3 = (_e106 < MAXK);
    } else {
        local_3 = false;
    }
    bool _e110 = local_3;
    if (_e110) {
        Particle p_8 = ConstructParticle(asfloat(parts.Load2(_e61*40+0)), asfloat(parts.Load2(_e61*40+8)), asuint(parts.Load(_e61*40+16)), asfloat(parts.Load(_e61*40+20)), asfloat(parts.Load(_e61*40+24)), asuint(parts.Load(_e61*40+28)), asuint(parts.Load(_e61*40+32)), asuint(parts.Load(_e61*40+36)));
        uint _e119 = asuint(genomes.Load(0+48+p_8.kind*224));
        if ((_e119 < 2147483648u)) {
            float _e126 = asfloat(genomes.Load(12+208+p_8.kind*224));
            local_4 = (_e126 >= 0.5);
        } else {
            local_4 = false;
        }
        bool _e130 = local_4;
        if (_e130) {
            float _e134 = asfloat(genomes.Load(152+p_8.kind*224));
            local_5 = (_e134 > 0.55);
        } else {
            local_5 = false;
        }
        bool _e138 = local_5;
        if (_e138) {
            const float2 _e139 = jellyAnchor(p_8);
            const float _e140 = tearDrawn(pi);
            if (((pi & JELLY_PIERCED) != 0u)) {
                const uint _e145 = genOf(pi);
                if ((_e145 >= TEAR_GONE)) {
                    JF _e148 = o;
                    const JF jf_16 = _e148;
                    const VertexOutput_vsJellyField jf_16_ = { jf_16.off, jf_16.tri, jf_16.fade, jf_16.hole, jf_16.amp, jf_16.fx, jf_16.disp, jf_16.pos };
                    return jf_16_;
                }
                float open = (0.6 + (0.9 * smoothstep(0.0, 1.2, _e140)));
                float _e157 = asfloat(genomes.Load(124+p_8.kind*224));
                const JF _e163 = jellyHoleQuad(_e139, p_8, _e61, vi, (max((0.204 * _e157), 0.2) * open));
                h = _e163;
                h.amp = 2.0;
                JF _e167 = h;
                const JF jf_17 = _e167;
                const VertexOutput_vsJellyField jf_17_ = { jf_17.off, jf_17.tri, jf_17.fade, jf_17.hole, jf_17.amp, jf_17.fx, jf_17.disp, jf_17.pos };
                return jf_17_;
            }
            const float _e168 = jellyAmp(pi, _e140);
            if ((_e168 <= 0.0)) {
                JF _e171 = o;
                const JF jf_18 = _e171;
                const VertexOutput_vsJellyField jf_18_ = { jf_18.off, jf_18.tri, jf_18.fade, jf_18.hole, jf_18.amp, jf_18.fx, jf_18.disp, jf_18.pos };
                return jf_18_;
            }
            float _e173 = asfloat(genomes.Load(124+p_8.kind*224));
            const float _e174 = jellyRho(_e173, pi);
            float r_2 = (1.4 * _e174);
            float2 _e179 = view.cam;
            const float2 _e181 = wrapd((_e139 - _e179));
            float2 _e187 = view.res;
            float _e192 = view.ppu;
            if (any(((abs(_e181) - (r_2).xx) > ((_e187 * 0.5) / (_e192).xx)))) {
                JF _e197 = o;
                const JF jf_19 = _e197;
                const VertexOutput_vsJellyField jf_19_ = { jf_19.off, jf_19.tri, jf_19.fade, jf_19.hole, jf_19.amp, jf_19.fx, jf_19.disp, jf_19.pos };
                return jf_19_;
            }
            o.off = ((uint2((vi & 1u), (vi >> 1u)) == (1u).xx) ? (r_2).xx : (-(r_2)).xx);
            float2 _e213 = o.off;
            float _e217 = view.ppu;
            const float4 _e219 = toClip(((_e181 + _e213) * _e217));
            o.pos = _e219;
            o.tri = (0.0).xxxx;
            float _e226 = view.mute;
            const bool _e227 = focusPass(p_8, _e61);
            o.fade = (_e227 ? 1.0 : _e226);
            o.hole = -(r_2);
            o.amp = _e168;
            o.fx = float2(0.0, (1.0 - smoothstep(0.0, 0.6, _e140)));
            const float2 _e244 = wrapd((_e139 - p_8.pos));
            o.disp = _e244;
            JF _e245 = o;
            const JF jf_20 = _e245;
            const VertexOutput_vsJellyField jf_20_ = { jf_20.off, jf_20.tri, jf_20.fade, jf_20.hole, jf_20.amp, jf_20.fx, jf_20.disp, jf_20.pos };
            return jf_20_;
        }
    }
    if ((n_3 == NONE)) {
        const JF _e248 = jellyHole(_e61, vi);
        const JF jf_21 = _e248;
        const VertexOutput_vsJellyField jf_21_ = { jf_21.off, jf_21.tri, jf_21.fade, jf_21.hole, jf_21.amp, jf_21.fx, jf_21.disp, jf_21.pos };
        return jf_21_;
    }
    Particle p_9 = ConstructParticle(asfloat(parts.Load2(_e61*40+0)), asfloat(parts.Load2(_e61*40+8)), asuint(parts.Load(_e61*40+16)), asfloat(parts.Load(_e61*40+20)), asfloat(parts.Load(_e61*40+24)), asuint(parts.Load(_e61*40+28)), asuint(parts.Load(_e61*40+32)), asuint(parts.Load(_e61*40+36)));
    if ((p_9.kind < FIRST_LIFE)) {
        JF _e255 = o;
        const JF jf_22 = _e255;
        const VertexOutput_vsJellyField jf_22_ = { jf_22.off, jf_22.tri, jf_22.fade, jf_22.hole, jf_22.amp, jf_22.fx, jf_22.disp, jf_22.pos };
        return jf_22_;
    }
    float _e258 = view.bond;
    if ((_e258 < 0.0)) {
        float _e267 = asfloat(genomes.Load(152+p_9.kind*224));
        local_6 = (_e267 <= 0.55);
    } else {
        local_6 = false;
    }
    bool _e271 = local_6;
    if (_e271) {
        const JF _e272 = jellyHole(_e61, vi);
        const JF jf_23 = _e272;
        const VertexOutput_vsJellyField jf_23_ = { jf_23.off, jf_23.tri, jf_23.fade, jf_23.hole, jf_23.amp, jf_23.fx, jf_23.disp, jf_23.pos };
        return jf_23_;
    }
    Particle q_1 = ConstructParticle(asfloat(parts.Load2(n_3*40+0)), asfloat(parts.Load2(n_3*40+8)), asuint(parts.Load(n_3*40+16)), asfloat(parts.Load(n_3*40+20)), asfloat(parts.Load(n_3*40+24)), asuint(parts.Load(n_3*40+28)), asuint(parts.Load(n_3*40+32)), asuint(parts.Load(n_3*40+36)));
    if (!((q_1.kind < FIRST_LIFE))) {
        const uint _e282 = bondKind(p_9, q_1);
        local_7 = (_e282 != BOND_JELLY);
    } else {
        local_7 = true;
    }
    bool _e286 = local_7;
    if (_e286) {
        JF _e287 = o;
        const JF jf_24 = _e287;
        const VertexOutput_vsJellyField jf_24_ = { jf_24.off, jf_24.tri, jf_24.fade, jf_24.hole, jf_24.amp, jf_24.fx, jf_24.disp, jf_24.pos };
        return jf_24_;
    }
    float _e290 = view.bond;
    if ((_e290 < 0.0)) {
        local_8 = ((p_9.info & JELLY_TORN) != 0u);
    } else {
        local_8 = false;
    }
    bool torn = local_8;
    const float _e303 = tearDrawn(p_9.info);
    float secs_1 = (torn ? _e303 : 1000.0);
    const float _e307 = jellyAmp(p_9.info, secs_1);
    float _e310 = view.bond;
    float amp_1 = ((_e310 < 0.0) ? _e307 : 1.0);
    if ((amp_1 <= 0.0)) {
        JF _e317 = o;
        const JF jf_25 = _e317;
        const VertexOutput_vsJellyField jf_25_ = { jf_25.off, jf_25.tri, jf_25.fade, jf_25.hole, jf_25.amp, jf_25.fx, jf_25.disp, jf_25.pos };
        return jf_25_;
    }
    o.fx = float2(0.0, (1.0 - smoothstep(0.0, 0.6, secs_1)));
    float2 at_2 = p_9.pos;
    const float2 _e329 = wrapd((q_1.pos - at_2));
    const float2 _e330 = jellyReach(_e329);
    b = _e330;
    if ((_e65.y != NONE)) {
        local_9 = (_e65.y != n_3);
    } else {
        local_9 = false;
    }
    bool _e340 = local_9;
    if (_e340) {
        Particle w_1 = ConstructParticle(asfloat(parts.Load2(_e65.y*40+0)), asfloat(parts.Load2(_e65.y*40+8)), asuint(parts.Load(_e65.y*40+16)), asfloat(parts.Load(_e65.y*40+20)), asfloat(parts.Load(_e65.y*40+24)), asuint(parts.Load(_e65.y*40+28)), asuint(parts.Load(_e65.y*40+32)), asuint(parts.Load(_e65.y*40+36)));
        if ((w_1.kind >= FIRST_LIFE)) {
            const uint _e350 = bondKind(p_9, w_1);
            local_10 = (_e350 == BOND_JELLY);
        } else {
            local_10 = false;
        }
        bool _e354 = local_10;
        if (_e354) {
            const float2 _e357 = wrapd((w_1.pos - at_2));
            const float2 _e358 = jellyReach(_e357);
            b = _e358;
        }
    }
    float _e363 = asfloat(genomes.Load(124+p_9.kind*224));
    const float _e365 = jellyRho(_e363, p_9.info);
    float2 _e366 = b;
    float2 lo_1 = (min(min(_e330, _e366), (0.0).xx) - (_e365).xx);
    float2 _e373 = b;
    float2 hi_1 = (max(max(_e330, _e373), (0.0).xx) + (_e365).xx);
    float2 _e382 = view.cam;
    const float2 _e384 = wrapd((at_2 - _e382));
    float2 _e388 = view.res;
    float _e394 = view.ppu;
    if (!(any(((_e384 + hi_1) < ((-(_e388) * 0.5) / (_e394).xx))))) {
        float2 _e405 = view.res;
        float _e410 = view.ppu;
        local_11 = any(((_e384 + lo_1) > ((_e405 * 0.5) / (_e410).xx)));
    } else {
        local_11 = true;
    }
    bool _e416 = local_11;
    if (_e416) {
        JF _e417 = o;
        const JF jf_26 = _e417;
        const VertexOutput_vsJellyField jf_26_ = { jf_26.off, jf_26.tri, jf_26.fade, jf_26.hole, jf_26.amp, jf_26.fx, jf_26.disp, jf_26.pos };
        return jf_26_;
    }
    o.off = ((uint2((vi & 1u), (vi >> 1u)) == (1u).xx) ? hi_1 : lo_1);
    float2 _e430 = o.off;
    float _e434 = view.ppu;
    const float4 _e436 = toClip(((_e384 + _e430) * _e434));
    o.pos = _e436;
    float2 _e438 = b;
    o.tri = float4(_e330, _e438);
    float _e443 = view.mute;
    const bool _e444 = focusPass(p_9, _e61);
    o.fade = (_e444 ? 1.0 : _e443);
    o.hole = -(_e365);
    o.amp = amp_1;
    const Sway _e451 = swayAt(p_9.id);
    if ((_e451.id == p_9.id)) {
        local_12 = (_e451.anchor.x <= -1.5);
    } else {
        local_12 = false;
    }
    bool _e462 = local_12;
    if (_e462) {
        float2 p0_ = (-(_e451.anchor) - (2.0).xx);
        const float2 _e471 = wrapd((p_9.pos - p0_));
        o.disp = _e471;
    }
    JF _e472 = o;
    const JF jf_27 = _e472;
    const VertexOutput_vsJellyField jf_27_ = { jf_27.off, jf_27.tri, jf_27.fade, jf_27.hole, jf_27.amp, jf_27.fx, jf_27.disp, jf_27.pos };
    return jf_27_;
}
