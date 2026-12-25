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

struct Anim {
    float grow;
    float sleep;
    float fed;
    float mark;
    float markAt;
    float gulp;
    float ate;
    float novel;
    bool born;
    bool seen;
};

struct Ghost {
    uint kind;
    uint role;
    uint how;
    float t;
    float2 face;
    float pack;
    float fed;
    float strikeAt;
    uint cause;
    bool engulfed;
    float eat;
};

struct Sprite {
    float3 col;
    uint shape;
    float px;
    float swim;
    uint kind;
    int _pad5_0;
    float3 live;
    Anim anim;
    Ghost ghost;
};

struct PointRec {
    float4 quad;
    float4 colPad;
    float4 geom;
    float4 morph;
    float4 squash;
    float4 jelly;
    float4 tile;
    float4 neck;
    float4 fx;
    uint4 bonds0_;
    uint4 bonds1_;
    uint4 contacts0_;
    uint4 contacts1_;
};

struct PointCellOut {
    PointRec rec;
    uint flags;
    int _end_pad_0;
    int _end_pad_1;
    int _end_pad_2;
};

static const uint MAXK = 1024u;
static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint HUSK = 2u;
static const uint LITTER = 32768u;
static const uint CYST = 14u;
static const uint WOKE = 15u;
static const uint STONE = 3u;
static const uint FRAMBOID = 4u;
static const uint CALCIFIED = 14u;
static const uint NONE = 4294967295u;
static const uint TOUCH_IDX = 134217727u;
static const uint TOUCH_AGE_MAX = 15u;
static const uint LOOK_BORN = 4096u;
static const uint LOOK_NOVEL = 2097152u;
static const uint QUAD_HEAD = 56u;
static const uint SHAPE_TILE = 64u;
static const uint SHAPE_COLS = 32u;
static const uint CRUMB_REEF = 16u;
static const uint BOND_WALL = 0u;
static const uint BOND_HYPHA = 4u;
static const uint BOND_STALK = 5u;
static const uint BOND_BRIDGE = 1u;
static const uint BOND_PAD = 3u;
static const uint BOND_JELLY = 7u;
static const uint BOND_THREAD = 2u;
static const uint BOND_NET = 6u;
static const uint NECK_KINDS = 67u;
static const bool INTERIOR = true;
static const bool NECKS = true;
static const bool SHAPE_ATLAS = true;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
ByteAddressBuffer intent : register(t3);
ByteAddressBuffer focus : register(t5);
ByteAddressBuffer bondsIn : register(t6);
ByteAddressBuffer touch : register(t8);
ByteAddressBuffer sway : register(t9);
ByteAddressBuffer heatField : register(t11);
RWByteAddressBuffer quadW : register(u15);
Texture2D<float4> shapeTex : register(t21);
SamplerState nagaSamplerHeap[2048]: register(s0, space0);
SamplerComparisonState nagaComparisonSamplerHeap[2048]: register(s0, space1);
StructuredBuffer<uint> nagaGroup0SamplerIndexArray : register(t0, space255);
static const SamplerState shapeSamp = nagaSamplerHeap[nagaGroup0SamplerIndexArray[22]];
Texture2D<uint4> shapePlans : register(t23);
RWByteAddressBuffer pointRecW : register(u38);

float sqr(float x)
{
    return (x * x);
}

float atan2z(float y, float x_1)
{
    bool local_4 = (bool)0;

    if ((x_1 == 0.0)) {
        local_4 = (y == 0.0);
    } else {
        local_4 = false;
    }
    bool _e10 = local_4;
    return (_e10 ? 0.0 : atan2(y, x_1));
}

float2 dirz(float2 v)
{
    return ((dot(v, v) > 1e-20) ? normalize(v) : float2(1.0, 0.0));
}

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
}

bool sheathOf(Genome g)
{
    bool local_5 = (bool)0;

    if ((g.photo > 0.55)) {
        local_5 = (g.tail.w >= 0.5);
    } else {
        local_5 = false;
    }
    bool _e11 = local_5;
    return _e11;
}

uint pcgHash(uint v_1)
{
    uint s_16 = ((v_1 * 747796405u) + 2891336453u);
    uint w_1 = (((s_16 >> ((s_16 >> 28u) + 4u)) ^ s_16) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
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

bool tailCell(Genome g_1, uint info_2)
{
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;

    if ((g_1.dev.x < 2147483648u)) {
        local_6 = (g_1.adhesion > 0.15);
    } else {
        local_6 = false;
    }
    bool _e12 = local_6;
    if (_e12) {
        local_7 = (g_1.tail.x > 0.0);
    } else {
        local_7 = false;
    }
    bool _e20 = local_7;
    if (_e20) {
        const uint _e23 = orderOf(info_2);
        local_8 = (_e23 == 2u);
    } else {
        local_8 = false;
    }
    bool _e27 = local_8;
    return _e27;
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

    float2 u_2 = ((p / world_1) * 6.2831855);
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
            s = (_e17 + (w[min(uint(_e18), 3u)].w * sin(((((w[min(uint(_e21), 3u)].x * u_2.x) + (w[min(uint(_e26), 3u)].y * u_2.y)) + (w[min(uint(_e32), 3u)].z * t)) + ph[min(uint(_e37), 3u)]))));
            float _e43 = n;
            uint _e44 = k;
            n = (_e43 + w[min(uint(_e44), 3u)].w);
        }
    }
    float _e51 = s;
    float _e54 = n;
    return smoothstep(0.35, 1.9, ((_e51 * 2.7) / max(_e54, 0.001)));
}

float thermoOf(Genome g_2)
{
    return (float((g_2.dev.w & 255u)) / 255.0);
}

Thermal ConstructThermal(float arg0, float arg1, float arg2, bool arg3) {
    Thermal ret = (Thermal)0;
    ret.perf = arg0;
    ret.stress = arg1;
    ret.x = arg2;
    ret.torpid = arg3;
    return ret;
}

Thermal thermalState(Genome g_3, float t_1, float specBonus, float torporAt, float flat, float warm)
{
    float x_2 = ((t_1 - g_3.topt) / max(g_3.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_3.tol - 2.0) / 13.0), 0.0, 1.0))));
    float y_1 = ((x_2 > 0.0) ? (max((x_2 - flat), 0.0) / warm) : min((x_2 + flat), 0.0));
    bool torpid = (x_2 < -(torporAt));
    const Thermal thermal = ConstructThermal((torpid ? 0.0 : (peak * exp((-(y_1) * y_1)))), smoothstep(0.3, 0.9, abs(x_2)), x_2, torpid);
    return thermal;
}

float cellTempo(uint id_1)
{
    const float _e3 = renderHash((id_1 ^ 1367130551u));
    return (0.72 + (0.84 * ((0.5 * _e3) + ((0.5 * _e3) * _e3))));
}

float birthDur(uint id_2)
{
    const float _e3 = renderHash((id_2 ^ 2654435769u));
    return (0.9 * (0.78 + (0.66 * ((0.55 * _e3) + ((0.45 * _e3) * _e3)))));
}

float budGrowth(float age, float dur)
{
    float t_6 = (clamp((age / dur), 0.0, 1.0) - 1.0);
    return ((1.0 + (((2.0 * t_6) * t_6) * t_6)) + (t_6 * t_6));
}

float actEnv(uint mode, float u)
{
    if ((mode == 1u)) {
        return sin((3.1415927 * smoothstep(0.0, 0.84, u)));
    }
    if ((mode == 2u)) {
        return sin((3.1415927 * smoothstep(0.0, 0.9, u)));
    }
    if ((mode == 3u)) {
        return (smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.18, 0.56, u)));
    }
    return (sin((3.1415927 * u)) * (0.9 + (0.1 * sin(((u * 6.2831855) * 2.0)))));
}

float2 actLungeStep(uint mode_1, float u_1, float2 dLive, float myR, float partR)
{
    bool local_9 = (bool)0;
    float gap = 0.0;

    float dist = length(dLive);
    float reach = ((4.2 * (myR + partR)) + 0.15);
    if (!((dist < 0.0001))) {
        local_9 = (dist > reach);
    } else {
        local_9 = true;
    }
    bool _e18 = local_9;
    if (_e18) {
        return (0.0).xx;
    }
    if ((mode_1 == 1u)) {
        gap = clamp((dist - ((myR + partR) * 0.8)), 0.0, (myR * 1.45));
    } else {
        if ((mode_1 == 2u)) {
            gap = clamp((dist - (myR * 0.1)), 0.0, (myR * 1.55));
        } else {
            if ((mode_1 == 3u)) {
                gap = clamp((dist - ((myR + partR) * 0.82)), 0.0, (myR * 1.35));
            } else {
                gap = clamp((dist - ((myR + partR) * 0.54)), 0.0, (myR * 1.4));
            }
        }
    }
    float _e62 = gap;
    const float _e63 = actEnv(mode_1, u_1);
    return ((dLive / (dist).xx) * ((_e62 * _e63) * (1.0 - smoothstep((0.75 * reach), reach, dist))));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint swaySlot2_(uint id_3, uint n_1)
{
    uint a_8 = naga_mod(id_3, n_1);
    uint b_5 = naga_mod((((id_3 ^ (id_3 >> 16u)) * 73244475u) ^ 2654435769u), n_1);
    return ((b_5 == a_8) ? naga_mod((a_8 + 1u), n_1) : b_5);
}

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint swaySlotOf(uint id_4)
{
    uint n_3 = ((NagaBufferLength(sway) - 0) / 120);
    uint a_9 = naga_mod(id_4, n_3);
    uint _e7 = asuint(sway.Load(0+a_9*120));
    if ((_e7 == id_4)) {
        return a_9;
    }
    const uint _e9 = swaySlot2_(id_4, n_3);
    uint _e13 = asuint(sway.Load(0+_e9*120));
    if ((_e13 == id_4)) {
        return _e9;
    }
    return NONE;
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

Sway swayAt(uint id_5)
{
    uint n_4 = ((NagaBufferLength(sway) - 0) / 120);
    Sway st_11 = ConstructSway(asuint(sway.Load(naga_mod(id_5, n_4)*120+0)), asuint(sway.Load(naga_mod(id_5, n_4)*120+4)), asuint(sway.Load(naga_mod(id_5, n_4)*120+8)), asfloat(sway.Load(naga_mod(id_5, n_4)*120+12)), asuint(sway.Load(naga_mod(id_5, n_4)*120+16)), asuint(sway.Load(naga_mod(id_5, n_4)*120+20)), asuint(sway.Load(naga_mod(id_5, n_4)*120+24)), asfloat(sway.Load(naga_mod(id_5, n_4)*120+28)), asuint(sway.Load(naga_mod(id_5, n_4)*120+32)), asfloat(sway.Load(naga_mod(id_5, n_4)*120+36)), asuint(sway.Load(naga_mod(id_5, n_4)*120+40)), asuint(sway.Load(naga_mod(id_5, n_4)*120+44)), asuint(sway.Load(naga_mod(id_5, n_4)*120+48)), asuint(sway.Load(naga_mod(id_5, n_4)*120+52)), asfloat(sway.Load2(naga_mod(id_5, n_4)*120+56)), asuint(sway.Load(naga_mod(id_5, n_4)*120+64)), asuint(sway.Load(naga_mod(id_5, n_4)*120+68)), asuint(sway.Load(naga_mod(id_5, n_4)*120+72)), asuint(sway.Load(naga_mod(id_5, n_4)*120+76)), asuint(sway.Load(naga_mod(id_5, n_4)*120+80)), asuint(sway.Load(naga_mod(id_5, n_4)*120+84)), asuint(sway.Load(naga_mod(id_5, n_4)*120+88)), asuint(sway.Load(naga_mod(id_5, n_4)*120+92)), asuint(sway.Load(naga_mod(id_5, n_4)*120+96)), asuint(sway.Load(naga_mod(id_5, n_4)*120+100)), asfloat(sway.Load2(naga_mod(id_5, n_4)*120+104)), asuint(sway.Load(naga_mod(id_5, n_4)*120+112)));
    if ((st_11.id == id_5)) {
        const Sway sway_1 = st_11;
        return sway_1;
    }
    const uint _e10 = swaySlot2_(id_5, n_4);
    Sway _e12 = ConstructSway(asuint(sway.Load(_e10*120+0)), asuint(sway.Load(_e10*120+4)), asuint(sway.Load(_e10*120+8)), asfloat(sway.Load(_e10*120+12)), asuint(sway.Load(_e10*120+16)), asuint(sway.Load(_e10*120+20)), asuint(sway.Load(_e10*120+24)), asfloat(sway.Load(_e10*120+28)), asuint(sway.Load(_e10*120+32)), asfloat(sway.Load(_e10*120+36)), asuint(sway.Load(_e10*120+40)), asuint(sway.Load(_e10*120+44)), asuint(sway.Load(_e10*120+48)), asuint(sway.Load(_e10*120+52)), asfloat(sway.Load2(_e10*120+56)), asuint(sway.Load(_e10*120+64)), asuint(sway.Load(_e10*120+68)), asuint(sway.Load(_e10*120+72)), asuint(sway.Load(_e10*120+76)), asuint(sway.Load(_e10*120+80)), asuint(sway.Load(_e10*120+84)), asuint(sway.Load(_e10*120+88)), asuint(sway.Load(_e10*120+92)), asuint(sway.Load(_e10*120+96)), asuint(sway.Load(_e10*120+100)), asfloat(sway.Load2(_e10*120+104)), asuint(sway.Load(_e10*120+112)));
    const Sway sway_2 = _e12;
    return sway_2;
}

bool swayFresh(Sway st, uint id_6)
{
    bool local_10 = (bool)0;

    if ((st.id == id_6)) {
        float _e8 = view.time;
        local_10 = ((abs((frac((((_e8 - st.time) / 4096.0) + 0.5)) - 0.5)) * 4096.0) <= 0.2);
    } else {
        local_10 = false;
    }
    bool _e24 = local_10;
    return _e24;
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float blockAt(uint base, float2 p_1)
{
    float2 _e4 = view.world;
    int2 g_5 = naga_f2i32(_e4);
    float2 u_3 = (p_1 - (0.5).xx);
    int2 i = naga_f2i32(floor(u_3));
    float2 t_7 = (u_3 - floor(u_3));
    int x0_ = naga_mod(asint(asuint(naga_mod(i.x, g_5.x)) + asuint(g_5.x)), g_5.x);
    int x1_ = naga_mod(asint(asuint(x0_) + asuint(int(1))), g_5.x);
    int y0_ = naga_mod(asint(asuint(naga_mod(i.y, g_5.y)) + asuint(g_5.y)), g_5.y);
    int y1_ = naga_mod(asint(asuint(y0_) + asuint(int(1))), g_5.y);
    uint row0_ = (base + uint(asint(asuint(y0_) * asuint(g_5.x))));
    uint row1_ = (base + uint(asint(asuint(y1_) * asuint(g_5.x))));
    float _e47 = asfloat(heatField.Load((row0_ + uint(x0_))*4));
    float _e52 = asfloat(heatField.Load((row0_ + uint(x1_))*4));
    float _e59 = asfloat(heatField.Load((row1_ + uint(x0_))*4));
    float _e64 = asfloat(heatField.Load((row1_ + uint(x1_))*4));
    return lerp(lerp(_e47, _e52, t_7.x), lerp(_e59, _e64, t_7.x), t_7.y);
}

float waterTempAt(float2 p_2)
{
    const float _e2 = blockAt(0u, p_2);
    return _e2;
}

bool iceShownAny()
{
    float _e2 = asfloat(heatField.Load(10485776));
    return (asuint(_e2) != 0u);
}

float iceShownAt(float2 p_3)
{
    const float _e2 = blockAt(2097156u, p_3);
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

bool focusPass(Particle p_4, uint index)
{
    bool local_11 = (bool)0;

    uint _e4 = view.focusOn;
    if ((_e4 == 0u)) {
        return true;
    }
    uint k_14 = p_4.kind;
    const bool _e9 = kindOn(k_14);
    if (!(_e9)) {
        return false;
    }
    if ((k_14 < FIRST_LIFE)) {
        return true;
    }
    uint _e17 = view.roleMask;
    const uint _e19 = roleOf(p_4.info);
    if ((((_e17 >> _e19) & 1u) == 0u)) {
        return false;
    }
    uint _e28 = view.stateMode;
    if ((_e28 == 0u)) {
        return true;
    }
    Genome g_6 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_14*224+0+0)), asuint(genomes.Load4(k_14*224+0+16)), asuint(genomes.Load4(k_14*224+0+32))), asuint(genomes.Load4(k_14*224+48)), asfloat(genomes.Load(k_14*224+64)), asfloat(genomes.Load(k_14*224+68)), asfloat(genomes.Load(k_14*224+72)), asfloat(genomes.Load(k_14*224+76)), asfloat(genomes.Load(k_14*224+80)), asfloat(genomes.Load(k_14*224+84)), asfloat(genomes.Load(k_14*224+88)), asfloat(genomes.Load(k_14*224+92)), asfloat(genomes.Load(k_14*224+96)), asfloat(genomes.Load(k_14*224+100)), asfloat(genomes.Load(k_14*224+104)), asfloat(genomes.Load(k_14*224+108)), asfloat(genomes.Load(k_14*224+112)), asfloat(genomes.Load(k_14*224+116)), asfloat(genomes.Load(k_14*224+120)), asfloat(genomes.Load(k_14*224+124)), asfloat(genomes.Load(k_14*224+128)), asfloat(genomes.Load(k_14*224+132)), asfloat(genomes.Load(k_14*224+136)), asfloat(genomes.Load(k_14*224+140)), asfloat(genomes.Load(k_14*224+144)), asfloat(genomes.Load(k_14*224+148)), asfloat(genomes.Load(k_14*224+152)), asuint(genomes.Load(k_14*224+156)), asuint(genomes.Load(k_14*224+160)), asuint(genomes.Load(k_14*224+164)), asfloat(genomes.Load(k_14*224+168)), asuint(genomes.Load(k_14*224+172)), asfloat(genomes.Load(k_14*224+176)), asfloat(genomes.Load(k_14*224+180)), asfloat(genomes.Load(k_14*224+184)), asfloat(genomes.Load(k_14*224+188)), asfloat(genomes.Load4(k_14*224+192)), asfloat(genomes.Load4(k_14*224+208)));
    float e = (p_4.energy / g_6.reproE);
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
        uint4 it_1 = asuint(intent.Load4(index*16));
        const float _e61 = waterTempAt(p_4.pos);
        const float _e62 = thermoOf(g_6);
        if ((it_1.w != NONE)) {
            local_11 = (it_1.w != it_1.z);
        } else {
            local_11 = false;
        }
        bool _e78 = local_11;
        float warmth = (_e61 + ((4.0 * _e62) * (1.0 + (0.5 * (float((it_1.z != NONE)) + float(_e78))))));
        const Thermal _e91 = thermalState(g_6, warmth, 0.25, 1.25, 0.5, 0.6);
        uint _e98 = view.stateMode;
        return ((_e98 == 5u) ? _e91.torpid : (_e91.x > 0.3));
    }
    return (p_4.age > (0.8 * g_6.lifespan));
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

bool isMember(uint id_7)
{
    uint lo = 0u;
    uint hi = (uint)0;
    uint it = 0u;

    uint _e5 = view.memberN;
    hi = _e5;
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e31 = it;
            it = (_e31 + 1u);
        }
        loop_init_1 = false;
        uint _e9 = it;
        if ((_e9 < 20u)) {
        } else {
            break;
        }
        {
            uint _e12 = lo;
            uint _e13 = hi;
            if ((_e12 >= _e13)) {
                break;
            }
            uint _e15 = lo;
            uint _e16 = hi;
            uint mid = naga_div((_e15 + _e16), 2u);
            uint v_3 = asuint(focus.Load((32u + mid)*4));
            if ((v_3 == id_7)) {
                return true;
            }
            if ((v_3 < id_7)) {
                lo = (mid + 1u);
            } else {
                hi = mid;
            }
        }
    }
    return false;
}

float2 wrapd(float2 d_1)
{
    float2 _e3 = view.world;
    float2 _e6 = view.world;
    return (d_1 - (_e3 * round((d_1 / _e6))));
}

float detailLOD(float radius)
{
    uint _e6 = view.detail;
    return (smoothstep(2.8, 6.0, radius) * float(_e6));
}

float fineLOD(float radius_1)
{
    return smoothstep(30.0, 65.0, radius_1);
}

float polygonRadius(float a, float sides, float roundness)
{
    float sector = (6.2831855 / sides);
    float th = (a - (sector * floor(((a / sector) + 0.5))));
    return lerp((cos((sector * 0.5)) / cos(th)), 1.0, roundness);
}

float2 localPoint(float2 v_2, float2 dir)
{
    return float2(dot(v_2, dir), dot(v_2, float2(-(dir.y), dir.x)));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

uint choosePlan(Genome g_4, uint role)
{
    bool local_12 = (bool)0;

    uint gene = naga_mod((naga_f2u32(g_4.shape) + (role * 5u)), 12u);
    const float _e14 = renderHash((g_4.serial ^ g_4.sig[0].x));
    if ((_e14 > 0.28)) {
        return gene;
    }
    if ((g_4.calcify > 0.55)) {
        return ((naga_mod(gene, 2u) == 0u) ? 4u : 7u);
    }
    if ((g_4.adhesion > 0.7)) {
        return ((naga_mod(gene, 2u) == 0u) ? 3u : 10u);
    }
    if ((g_4.advect < 0.18)) {
        local_12 = (g_4.swim < 0.25);
    } else {
        local_12 = false;
    }
    bool _e46 = local_12;
    if (_e46) {
        return 9u;
    }
    if ((g_4.photo > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 11u : 3u);
    }
    if ((g_4.dFlesh > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 2u : 1u);
    }
    if ((g_4.swim > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 6u : 5u);
    }
    return gene;
}

uint choosePlanAt(uint k_2, uint role_1)
{
    bool local_13 = (bool)0;

    float _e5 = asfloat(genomes.Load(128+k_2*224));
    uint gene_1 = naga_mod((naga_f2u32(_e5) + (role_1 * 5u)), 12u);
    uint _e13 = asuint(genomes.Load(164+k_2*224));
    uint _e17 = asuint(genomes.Load(0+0+0+k_2*224));
    const float _e19 = renderHash((_e13 ^ _e17));
    if ((_e19 > 0.28)) {
        return gene_1;
    }
    float _e23 = asfloat(genomes.Load(180+k_2*224));
    if ((_e23 > 0.55)) {
        return ((naga_mod(gene_1, 2u) == 0u) ? 4u : 7u);
    }
    float _e34 = asfloat(genomes.Load(176+k_2*224));
    if ((_e34 > 0.7)) {
        return ((naga_mod(gene_1, 2u) == 0u) ? 3u : 10u);
    }
    float _e45 = asfloat(genomes.Load(140+k_2*224));
    if ((_e45 < 0.18)) {
        float _e51 = asfloat(genomes.Load(144+k_2*224));
        local_13 = (_e51 < 0.25);
    } else {
        local_13 = false;
    }
    bool _e55 = local_13;
    if (_e55) {
        return 9u;
    }
    float _e58 = asfloat(genomes.Load(152+k_2*224));
    if ((_e58 > 0.6)) {
        return ((naga_mod(gene_1, 2u) == 0u) ? 11u : 3u);
    }
    float _e69 = asfloat(genomes.Load(104+k_2*224));
    if ((_e69 > 0.6)) {
        return ((naga_mod(gene_1, 2u) == 0u) ? 2u : 1u);
    }
    float _e80 = asfloat(genomes.Load(144+k_2*224));
    if ((_e80 > 0.6)) {
        return ((naga_mod(gene_1, 2u) == 0u) ? 6u : 5u);
    }
    return gene_1;
}

float smin(float a_1, float b_1, float k_3)
{
    float h_1 = (max((k_3 - abs((a_1 - b_1))), 0.0) / max(k_3, 1e-5));
    return (min(a_1, b_1) - (((h_1 * h_1) * k_3) * 0.25));
}

float smax(float a_2, float b_2, float k_4)
{
    const float _e5 = smin(-(a_2), -(b_2), k_4);
    return -(_e5);
}

float sdSeg(float2 p_5, float2 a_3, float2 b_3)
{
    float2 pa = (p_5 - a_3);
    float2 ba = (b_3 - a_3);
    float h_2 = clamp((dot(pa, ba) / max(dot(ba, ba), 1e-6)), 0.0, 1.0);
    return length((pa - (ba * h_2)));
}

float facetSD(float2 q, float radius_2, float sides_1, float rounding, float calcify)
{
    float c_3 = smoothstep(0.35, 0.92, calcify);
    if ((c_3 < 0.01)) {
        return (length(q) - radius_2);
    }
    const float _e14 = atan2z(q.y, q.x);
    float meanR = lerp((0.5 + (0.5 * cos((6.2831855 / (2.0 * sides_1))))), 1.0, rounding);
    const float _e34 = polygonRadius((_e14 + (0.14 * sin(((_e14 * 3.0) + 1.7)))), sides_1, rounding);
    float r_1 = lerp(1.0, (_e34 / max(meanR, 0.6)), c_3);
    return (length(q) - (radius_2 * r_1));
}

float loboseSD(float2 q_1, float2 s_1, float time, float calcify_1)
{
    const float _e6 = atan2z(q_1.y, q_1.x);
    float lobes = (3.0 + floor((s_1.x * 3.0)));
    float ph_1 = ((s_1.y * 6.2831855) + (time * 0.23));
    float w1_ = (0.13 * sin(((_e6 * lobes) + ph_1)));
    float w2_ = (0.065 * cos((((_e6 * (lobes - 1.0)) - (ph_1 * 0.7)) + 0.8)));
    float w3_ = (0.032 * sin(((_e6 * (lobes + 2.0)) + (s_1.x * 5.0))));
    float edge = (((0.72 + w1_) + w2_) + w3_);
    const float _e56 = facetSD(q_1, edge, (8.0 + floor((s_1.y * 3.0))), 0.55, calcify_1);
    return _e56;
}

float radiateSD(float2 q_2, float2 s_2, bool filose, float calcify_2)
{
    const float _e6 = atan2z(q_2.y, q_2.x);
    float r_2 = length(q_2);
    float arms = (filose ? (5.0 + floor((s_2.x * 3.0))) : (3.0 + floor((s_2.x * 2.0))));
    float bend = ((0.28 * sin(((r_2 * 3.8) + (s_2.y * 5.0)))) + (0.14 * sin(((_e6 * 2.0) + s_2.y))));
    float c_4 = max(0.0, cos(((_e6 * arms) + bend)));
    float lobe = (filose ? pow(c_4, 3.2) : pow(c_4, 1.9));
    float core = (filose ? 0.36 : 0.39);
    float reach_1 = ((filose ? 0.5 : 0.47) + (0.055 * sin(((_e6 * 3.0) + (s_2.x * 6.2831855)))));
    float armSD = ((r_2 - (core + (reach_1 * lobe))) * (filose ? 0.68 : 0.76));
    const float _e75 = facetSD(q_2, (core + 0.06), 9.0, 0.55, calcify_2);
    const float _e79 = smin(_e75, armSD, (filose ? 0.12 : 0.16));
    return _e79;
}

float desmidSD(float2 q_3, float2 s_3, float calcify_3)
{
    float side = ((q_3.x > 0.0) ? 1.0 : -1.0);
    float2 v_4 = (q_3 - float2((side * 0.4), (0.025 * side)));
    const float _e17 = atan2z(v_4.y, v_4.x);
    float nScallop = (4.0 + floor((s_3.x * 3.0)));
    float edge_1 = (0.41 + (0.055 * cos(((_e17 * nScallop) + ((side * s_3.y) * 1.5)))));
    const float _e41 = facetSD((v_4 * float2(1.08, 0.9)), edge_1, 8.0, 0.45, calcify_3);
    const float _e48 = sdSeg(q_3, float2(-0.34, 0.0), float2(0.34, 0.0));
    float isthmus = (_e48 - 0.15);
    const float _e52 = smin(_e41, isthmus, 0.12);
    return _e52;
}

float hornSD(float2 q_4, float2 s_4, float calcify_4)
{
    const float _e10 = facetSD((q_4 * float2(1.22, 0.92)), 0.59, 6.0, 0.48, calcify_4);
    const float _e29 = sdSeg((q_4 - float2(0.0, ((0.05 * q_4.x) * q_4.x))), float2(0.08, 0.18), float2((0.2 + (s_4.y * 0.1)), 0.7));
    float h1_ = ((_e29 - lerp(0.14, 0.042, clamp(((q_4.y - 0.16) / 0.56), 0.0, 1.0))) * 2.2);
    const float _e62 = sdSeg((q_4 + float2(((0.04 * q_4.y) * q_4.y), 0.0)), float2(-0.08, -0.16), float2((-0.3 - (s_4.x * 0.08)), -0.68));
    float h2_1 = ((_e62 - lerp(0.13, 0.04, clamp(((-(q_4.y) - 0.14) / 0.56), 0.0, 1.0))) * 2.2);
    const float _e79 = smin(h1_, h2_1, 0.12);
    const float _e81 = smin(_e10, _e79, 0.14);
    return _e81;
}

float spindleSD(float2 q_5, float2 s_5, float calcify_5)
{
    float curve = ((0.14 * sin(((q_5.x * 3.0) + (s_5.y * 3.0)))) + (((s_5.x - 0.5) * 0.14) * (1.0 - (q_5.x * q_5.x))));
    float2 v_5 = float2(q_5.x, (q_5.y + curve));
    float u_4 = clamp((v_5.x / 0.9), -1.0, 1.0);
    float r_3 = (((0.37 * pow(max(0.0, (1.0 - (u_4 * u_4))), 0.58)) * (1.0 + (0.12 * u_4))) + 0.03);
    const float _e57 = sdSeg(v_5, float2(-0.86, 0.0), float2(0.86, 0.0));
    float d_2 = (_e57 - r_3);
    return (d_2 * 0.85);
}

float slipperSD(float2 q_6, float2 s_6, float calcify_6)
{
    float2 v_6 = float2(q_6.x, ((q_6.y + (0.11 * q_6.x)) + (0.055 * sin(((q_6.x * 4.5) + s_6.y)))));
    const float _e30 = facetSD((v_6 * float2(0.82, 1.36)), (0.72 - (0.065 * q_6.x)), 10.0, 0.6, calcify_6);
    float mouth = (length(((v_6 - float2(0.08, 0.44)) * float2(0.95, 1.55))) - 0.24);
    const float _e44 = smax(_e30, -(mouth), 0.11);
    return _e44;
}

float spiralSD(float2 q_7, float2 s_7, float calcify_7)
{
    float sd = 10.0;
    uint j = 0u;

    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e40 = j;
            j = (_e40 + 1u);
        }
        loop_init_2 = false;
        uint _e7 = j;
        if ((_e7 < 6u)) {
        } else {
            break;
        }
        {
            uint _e10 = j;
            float t_8 = (float(_e10) / 5.0);
            float a_10 = ((t_8 * 5.2) + (s_7.y * 0.7));
            float2 c_5 = (float2(cos(a_10), sin(a_10)) * (0.11 + (t_8 * 0.36)));
            const float _e35 = facetSD((q_7 - c_5), (0.2 + (t_8 * 0.23)), 8.0, 0.5, calcify_7);
            float _e36 = sd;
            const float _e38 = smin(_e36, _e35, 0.075);
            sd = _e38;
        }
    }
    float _e42 = sd;
    return _e42;
}

float vacuolateSD(float2 q_8, float2 s_8, float calcify_8)
{
    const float _e5 = atan2z(q_8.y, q_8.x);
    const float _e27 = facetSD(q_8, ((0.79 + (0.05 * sin(((_e5 * 4.0) + (s_8.y * 5.0))))) + (0.03 * cos(((_e5 * 3.0) - 0.7)))), 9.0, 0.5, calcify_8);
    float2 center_ = float2((0.15 + (s_8.x * 0.26)), 0.08);
    float hole = (length(((q_8 - center_) * float2(1.0, 1.1))) - (0.33 + (s_8.x * 0.09)));
    const float _e49 = smax(_e27, -(hole), 0.085);
    return _e49;
}

float bellSD(float2 q_9, float2 s_9, float calcify_9)
{
    float2 v_7 = (q_9 - float2(0.22, 0.02));
    float u_5 = clamp(((v_7.x + 0.42) / 0.8), 0.0, 1.0);
    float cupW = ((0.14 + (0.34 * smoothstep(0.0, 0.82, u_5))) + (0.06 * smoothstep(0.75, 1.0, u_5)));
    const float _e34 = sdSeg(v_7, float2(-0.36, 0.0), float2(0.32, 0.0));
    float cup = (_e34 - cupW);
    float disc = (length(((v_7 - float2(0.56, 0.0)) * float2(1.2, 0.95))) - 0.26);
    const float _e49 = smax(cup, -(disc), 0.1);
    float2 sv = float2(q_9.x, (q_9.y - (0.11 * sin(((q_9.x * 6.5) + (s_9.y * 6.2831855))))));
    const float _e70 = sdSeg(sv, float2(-0.92, 0.0), float2(-0.14, 0.0));
    float stalk = (_e70 - 0.052);
    const float _e74 = smin(_e49, stalk, 0.13);
    return _e74;
}

float chainSD(float2 q_10, float2 s_10, float calcify_10)
{
    float sd_1 = 10.0;
    uint j_1 = 0u;
    bool local_14 = (bool)0;

    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e66 = j_1;
            j_1 = (_e66 + 1u);
        }
        loop_init_3 = false;
        uint _e7 = j_1;
        if ((_e7 < 4u)) {
        } else {
            break;
        }
        {
            uint _e10 = j_1;
            float x_3 = ((float(_e10) - 1.5) * 0.41);
            float2 v_8 = (q_10 - float2(x_3, (0.13 * sin(((x_3 * 4.8) + (s_10.y * 5.0))))));
            uint _e27 = j_1;
            if (!((_e27 == 1u))) {
                uint _e33 = j_1;
                local_14 = (_e33 == 2u);
            } else {
                local_14 = true;
            }
            bool _e37 = local_14;
            uint _e43 = j_1;
            float r_4 = ((0.27 + (0.04 * float(_e37))) + (0.025 * sin(((float(_e43) * 2.1) + (s_10.x * 5.0)))));
            const float _e61 = facetSD((v_8 * float2(0.95, 1.06)), r_4, 7.0, 0.55, calcify_10);
            float _e62 = sd_1;
            const float _e64 = smin(_e62, _e61, 0.085);
            sd_1 = _e64;
        }
    }
    float _e68 = sd_1;
    return _e68;
}

float latticeSD(float2 q_11, float2 s_11, float calcify_11)
{
    float2 v_9 = float2(q_11.x, (q_11.y + (0.09 * sin(((q_11.x * 3.6) + (s_11.y * 3.0))))));
    float c_6 = smoothstep(0.3, 0.85, calcify_11);
    float p_25 = lerp(1.42, 1.1, c_6);
    float ax = pow(((abs(v_9.x) * 1.02) + 0.0001), p_25);
    float ay = pow(((abs(v_9.y) * 1.78) + 0.0001), p_25);
    float lens = ((pow((ax + ay), (1.0 / p_25)) - lerp(0.92, 1.02, c_6)) * 0.65);
    return lens;
}

float2 morphOfAt(uint k_5)
{
    uint _e4 = asuint(genomes.Load(164+k_5*224));
    uint _e8 = asuint(genomes.Load(4+0+0+k_5*224));
    const float _e10 = renderHash((_e4 ^ _e8));
    uint _e12 = asuint(genomes.Load(164+k_5*224));
    uint _e16 = asuint(genomes.Load(0+16+0+k_5*224));
    const float _e20 = renderHash(((_e12 ^ _e16) ^ 917u));
    return float2(_e10, _e20);
}

float bodySD(float2 q_12, uint shape, float2 s_12, float time_1, float calcify_12)
{
    switch(shape) {
        case 1u: {
            const float _e6 = radiateSD(q_12, s_12, true, calcify_12);
            return _e6;
        }
        case 2u: {
            const float _e8 = radiateSD(q_12, s_12, false, calcify_12);
            return _e8;
        }
        case 3u: {
            const float _e9 = desmidSD(q_12, s_12, calcify_12);
            return _e9;
        }
        case 4u: {
            const float _e10 = hornSD(q_12, s_12, calcify_12);
            return _e10;
        }
        case 5u: {
            const float _e11 = spindleSD(q_12, s_12, calcify_12);
            return _e11;
        }
        case 6u: {
            const float _e12 = slipperSD(q_12, s_12, calcify_12);
            return _e12;
        }
        case 7u: {
            const float _e13 = spiralSD(q_12, s_12, calcify_12);
            return _e13;
        }
        case 8u: {
            const float _e14 = vacuolateSD(q_12, s_12, calcify_12);
            return _e14;
        }
        case 9u: {
            const float _e15 = bellSD(q_12, s_12, calcify_12);
            return _e15;
        }
        case 10u: {
            const float _e16 = chainSD(q_12, s_12, calcify_12);
            return _e16;
        }
        case 11u: {
            const float _e17 = latticeSD(q_12, s_12, calcify_12);
            return _e17;
        }
        default: {
            const float _e18 = loboseSD(q_12, s_12, time_1, calcify_12);
            return _e18;
        }
    }
}

float bodyAspect(float2 s_13, float swim, float pace)
{
    return (((0.82 + (s_13.x * 0.38)) + (min(swim, 1.5) * 0.1)) * (1.0 + (0.3 * pace)));
}

float2 cellDirectionWith(Particle p_6, Sway st_1, bool hasSt)
{
    uint _e4 = st_1.face;
    float2 v_10 = (hasSt ? float2(f16tof32(_e4), f16tof32((_e4) >> 16)) : p_6.vel);
    const float _e8 = renderHash(p_6.id);
    const float _e13 = atan2z(v_10.y, v_10.x);
    float a_11 = ((dot(v_10, v_10) > 1e-6) ? _e13 : (_e8 * 6.2831855));
    return float2(cos(a_11), sin(a_11));
}

float2 bodyDirectionWith(uint ii, Particle p_7, Sway st_2, bool hasSt_1)
{
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;

    uint m_1 = asuint(intent.Load(8+ii*16));
    uint _e13 = asuint(genomes.Load(0+48+p_7.kind*224));
    if (!((_e13 >= 2147483648u))) {
        Genome _e19 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_7.kind*224+0+0)), asuint(genomes.Load4(p_7.kind*224+0+16)), asuint(genomes.Load4(p_7.kind*224+0+32))), asuint(genomes.Load4(p_7.kind*224+48)), asfloat(genomes.Load(p_7.kind*224+64)), asfloat(genomes.Load(p_7.kind*224+68)), asfloat(genomes.Load(p_7.kind*224+72)), asfloat(genomes.Load(p_7.kind*224+76)), asfloat(genomes.Load(p_7.kind*224+80)), asfloat(genomes.Load(p_7.kind*224+84)), asfloat(genomes.Load(p_7.kind*224+88)), asfloat(genomes.Load(p_7.kind*224+92)), asfloat(genomes.Load(p_7.kind*224+96)), asfloat(genomes.Load(p_7.kind*224+100)), asfloat(genomes.Load(p_7.kind*224+104)), asfloat(genomes.Load(p_7.kind*224+108)), asfloat(genomes.Load(p_7.kind*224+112)), asfloat(genomes.Load(p_7.kind*224+116)), asfloat(genomes.Load(p_7.kind*224+120)), asfloat(genomes.Load(p_7.kind*224+124)), asfloat(genomes.Load(p_7.kind*224+128)), asfloat(genomes.Load(p_7.kind*224+132)), asfloat(genomes.Load(p_7.kind*224+136)), asfloat(genomes.Load(p_7.kind*224+140)), asfloat(genomes.Load(p_7.kind*224+144)), asfloat(genomes.Load(p_7.kind*224+148)), asfloat(genomes.Load(p_7.kind*224+152)), asuint(genomes.Load(p_7.kind*224+156)), asuint(genomes.Load(p_7.kind*224+160)), asuint(genomes.Load(p_7.kind*224+164)), asfloat(genomes.Load(p_7.kind*224+168)), asuint(genomes.Load(p_7.kind*224+172)), asfloat(genomes.Load(p_7.kind*224+176)), asfloat(genomes.Load(p_7.kind*224+180)), asfloat(genomes.Load(p_7.kind*224+184)), asfloat(genomes.Load(p_7.kind*224+188)), asfloat(genomes.Load4(p_7.kind*224+192)), asfloat(genomes.Load4(p_7.kind*224+208)));
        const bool _e21 = tailCell(_e19, p_7.info);
        local_15 = _e21;
    } else {
        local_15 = true;
    }
    bool _e23 = local_15;
    if (_e23) {
        float _e27 = asfloat(genomes.Load(176+p_7.kind*224));
        local_16 = (_e27 > 0.15);
    } else {
        local_16 = false;
    }
    bool _e31 = local_16;
    if (_e31) {
        local_17 = (m_1 < ((NagaBufferLength(parts) - 0) / 40));
    } else {
        local_17 = false;
    }
    bool _e38 = local_17;
    if (_e38) {
        local_18 = (m_1 != ii);
    } else {
        local_18 = false;
    }
    bool _e43 = local_18;
    if (_e43) {
        uint _e49 = asuint(parts.Load(16+m_1*40));
        local_19 = (_e49 == p_7.kind);
    } else {
        local_19 = false;
    }
    bool _e53 = local_19;
    if (_e53) {
        float2 _e58 = asfloat(parts.Load2(0+m_1*40));
        const float2 _e60 = wrapd((p_7.pos - _e58));
        if ((dot(_e60, _e60) > 1e-10)) {
            return normalize(_e60);
        }
    }
    const float2 _e65 = cellDirectionWith(p_7, st_2, hasSt_1);
    return _e65;
}

float packRoom(float pack, float size)
{
    bool local_20 = (bool)0;

    float _e4 = view.pointSize;
    const float _e6 = detailLOD((_e4 * size));
    if (!((_e6 <= 0.0))) {
        local_20 = !((pack > 0.01));
    } else {
        local_20 = true;
    }
    bool _e16 = local_20;
    if (_e16) {
        return 1.0;
    }
    float _e20 = view.linkR;
    float room = ((0.75 * _e20) * sqrt((0.6046 / pack)));
    return lerp(1.0, min(1.0, (room / (0.085 * size))), _e6);
}

float packFitWith(Particle p_8, uint index_1, float size_1, Sway st_3, bool hasSt_2)
{
    float _e7 = view.pointSize;
    const float _e9 = detailLOD((_e7 * size_1));
    if ((_e9 <= 0.0)) {
        return 1.0;
    }
    if (hasSt_2) {
        const float _e14 = packRoom(st_3.pack, size_1);
        return _e14;
    }
    uint4 it_2 = asuint(intent.Load4(index_1*16));
    if (((it_2.x & 3u) == 2u)) {
        return 1.0;
    }
    const float _e26 = packRoom(asfloat(it_2.y), size_1);
    return _e26;
}

Anim ConstructAnim(float arg0, float arg1, float arg2, float arg3, float arg4, float arg5, float arg6, float arg7, bool arg8, bool arg9) {
    Anim ret = (Anim)0;
    ret.grow = arg0;
    ret.sleep = arg1;
    ret.fed = arg2;
    ret.mark = arg3;
    ret.markAt = arg4;
    ret.gulp = arg5;
    ret.ate = arg6;
    ret.novel = arg7;
    ret.born = arg8;
    ret.seen = arg9;
    return ret;
}

Anim animOfWith(Particle p_9, float reproE, Sway st_4, bool hasSt_3)
{
    Anim a_4 = (Anim)0;
    bool local_21 = (bool)0;

    a_4 = ConstructAnim(1.0, float(((p_9.info & 15u) == CYST)), (p_9.energy / max(reproE, 0.01)), 0.0, 0.0, 0.0, 99.0, 0.0, false, false);
    if (!(hasSt_3)) {
        Anim _e25 = a_4;
        const Anim anim = _e25;
        return anim;
    }
    a_4.seen = true;
    const float _e29 = birthDur(p_9.id);
    if (((st_4.look & LOOK_BORN) != 0u)) {
        local_21 = (p_9.age < _e29);
    } else {
        local_21 = false;
    }
    bool _e41 = local_21;
    a_4.born = _e41;
    bool _e43 = a_4.born;
    if (_e43) {
        const float _e46 = budGrowth(p_9.age, _e29);
        a_4.grow = _e46;
    }
    uint _e47 = st_4.sleep;
    float2 sl = float2(f16tof32(_e47), f16tof32((_e47) >> 16));
    a_4.sleep = sl.x;
    uint _e52 = st_4.fed;
    a_4.fed = float2(f16tof32(_e52), f16tof32((_e52) >> 16)).x;
    uint _e55 = st_4.ev;
    float2 ev = float2(f16tof32(_e55), f16tof32((_e55) >> 16));
    a_4.mark = sl.y;
    a_4.markAt = ((float(((st_4.look >> 13u) & 255u)) / 256.0) * 6.2831855);
    const float _e71 = cellTempo(p_9.id);
    float gulpT = (0.4 * _e71);
    a_4.gulp = ((ev.y < gulpT) ? sin(((3.1415927 * ev.y) / gulpT)) : 0.0);
    a_4.ate = ev.y;
    if (((st_4.look & LOOK_NOVEL) != 0u)) {
        a_4.novel = max(0.0, (1.0 - (p_9.age / 2.5)));
    }
    Anim _e99 = a_4;
    const Anim anim_1 = _e99;
    return anim_1;
}

float animScale(Anim a_5)
{
    return (lerp(0.3, 1.0, a_5.grow) * (1.0 + (0.1 * a_5.gulp)));
}

float2 actLungeOffset(Particle p_10, Sway st_5)
{
    bool local_22 = (bool)0;
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;

    uint mode_2 = (st_5.actInfo & 15u);
    if ((mode_2 == 0u)) {
        return (0.0).xx;
    }
    uint _e9 = st_5.actTime;
    float2 aT = float2(f16tof32(_e9), f16tof32((_e9) >> 16));
    if ((p_10.kind >= FIRST_LIFE)) {
        if (!((mode_2 > 4u))) {
            local_22 = (aT.y <= 0.01);
        } else {
            local_22 = true;
        }
        bool _e23 = local_22;
        if (!(_e23)) {
            local_23 = (aT.x >= aT.y);
        } else {
            local_23 = true;
        }
        bool _e31 = local_23;
        if (_e31) {
            return (0.0).xx;
        }
        Genome g_7 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_10.kind*224+0+0)), asuint(genomes.Load4(p_10.kind*224+0+16)), asuint(genomes.Load4(p_10.kind*224+0+32))), asuint(genomes.Load4(p_10.kind*224+48)), asfloat(genomes.Load(p_10.kind*224+64)), asfloat(genomes.Load(p_10.kind*224+68)), asfloat(genomes.Load(p_10.kind*224+72)), asfloat(genomes.Load(p_10.kind*224+76)), asfloat(genomes.Load(p_10.kind*224+80)), asfloat(genomes.Load(p_10.kind*224+84)), asfloat(genomes.Load(p_10.kind*224+88)), asfloat(genomes.Load(p_10.kind*224+92)), asfloat(genomes.Load(p_10.kind*224+96)), asfloat(genomes.Load(p_10.kind*224+100)), asfloat(genomes.Load(p_10.kind*224+104)), asfloat(genomes.Load(p_10.kind*224+108)), asfloat(genomes.Load(p_10.kind*224+112)), asfloat(genomes.Load(p_10.kind*224+116)), asfloat(genomes.Load(p_10.kind*224+120)), asfloat(genomes.Load(p_10.kind*224+124)), asfloat(genomes.Load(p_10.kind*224+128)), asfloat(genomes.Load(p_10.kind*224+132)), asfloat(genomes.Load(p_10.kind*224+136)), asfloat(genomes.Load(p_10.kind*224+140)), asfloat(genomes.Load(p_10.kind*224+144)), asfloat(genomes.Load(p_10.kind*224+148)), asfloat(genomes.Load(p_10.kind*224+152)), asuint(genomes.Load(p_10.kind*224+156)), asuint(genomes.Load(p_10.kind*224+160)), asuint(genomes.Load(p_10.kind*224+164)), asfloat(genomes.Load(p_10.kind*224+168)), asuint(genomes.Load(p_10.kind*224+172)), asfloat(genomes.Load(p_10.kind*224+176)), asfloat(genomes.Load(p_10.kind*224+180)), asfloat(genomes.Load(p_10.kind*224+184)), asfloat(genomes.Load(p_10.kind*224+188)), asfloat(genomes.Load4(p_10.kind*224+192)), asfloat(genomes.Load4(p_10.kind*224+208)));
        const uint _e42 = roleOf(p_10.info);
        float myR_1 = ((0.085 * g_7.size) * (1.0 - (0.12 * float(_e42))));
        float partR_1 = ((float(((st_5.actInfo >> 12u) & 255u)) / 255.0) * 0.4);
        const float2 _e68 = wrapd((st_5.actTarget - p_10.pos));
        const float2 _e69 = actLungeStep(mode_2, clamp((aT.x / aT.y), 0.0, 1.0), _e68, myR_1, partR_1);
        return _e69;
    }
    if ((p_10.kind == HUSK)) {
        if (!((mode_2 == 5u))) {
            local_25 = (mode_2 == 7u);
        } else {
            local_25 = true;
        }
        bool _e83 = local_25;
        local_24 = _e83;
    } else {
        local_24 = false;
    }
    bool _e85 = local_24;
    if (_e85) {
        const float _e92 = cellTempo(p_10.id);
        float dur_1 = (((mode_2 == 5u) ? 0.9 : 1.152) * _e92);
        float u_6 = clamp((p_10.age / dur_1), 0.0, 1.0);
        const float2 _e102 = wrapd((st_5.actTarget - p_10.pos));
        float dist_1 = length(_e102);
        if (!((dist_1 < 0.0001))) {
            local_26 = (dist_1 > 0.75);
        } else {
            local_26 = true;
        }
        bool _e112 = local_26;
        if (_e112) {
            return (0.0).xx;
        }
        float reachK = (1.0 - smoothstep(0.6, 0.75, dist_1));
        if ((mode_2 == 5u)) {
            float s_17 = smoothstep(0.05, 0.68, u_6);
            return (_e102 * ((((s_17 * s_17) * (3.0 - (2.0 * s_17))) * 0.92) * reachK));
        }
        return (_e102 * ((0.2 * smoothstep(0.0, 0.62, u_6)) * reachK));
    }
    return (0.0).xx;
}

float2 deathOffset(Particle p_11, Sway st_6)
{
    float2 off = (float2)0;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;

    float ease = (1.0 - smoothstep(0.0, 0.35, p_11.age));
    if ((ease <= 0.0)) {
        return (0.0).xx;
    }
    uint _e12 = st_6.visOff;
    off = float2(f16tof32(_e12), f16tof32((_e12) >> 16));
    uint m_2 = (st_6.actInfo & 15u);
    uint _e18 = st_6.actTime;
    float2 aT_1 = float2(f16tof32(_e18), f16tof32((_e18) >> 16));
    uint k_15 = (st_6.look & 1023u);
    if ((m_2 >= 1u)) {
        local_27 = (m_2 <= 4u);
    } else {
        local_27 = false;
    }
    bool _e30 = local_27;
    if (_e30) {
        local_28 = (aT_1.y > 0.01);
    } else {
        local_28 = false;
    }
    bool _e37 = local_28;
    if (_e37) {
        local_29 = (aT_1.x < aT_1.y);
    } else {
        local_29 = false;
    }
    bool _e44 = local_29;
    if (_e44) {
        float _e48 = asfloat(genomes.Load(124+k_15*224));
        float myR_2 = ((0.085 * _e48) * (1.0 - (0.12 * float(((st_6.look >> 10u) & 3u)))));
        float2 _e62 = off;
        const float2 _e72 = wrapd((st_6.actTarget - p_11.pos));
        const float2 _e83 = actLungeStep(m_2, clamp((aT_1.x / aT_1.y), 0.0, 1.0), _e72, myR_2, ((float(((st_6.actInfo >> 12u) & 255u)) / 255.0) * 0.4));
        off = (_e62 + _e83);
    }
    if (((st_6.look & LOOK_BORN) != 0u)) {
        float2 _e90 = off;
        uint _e91 = st_6.shift;
        off = (_e90 + float2(f16tof32(_e91), f16tof32((_e91) >> 16)));
    }
    float2 _e94 = off;
    return (_e94 * ease);
}

float2 drawnPosWith(Particle p_12, Sway st_7, bool hasSt_4)
{
    float2 pos = (float2)0;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;
    bool local_32 = (bool)0;
    bool local_33 = (bool)0;
    bool local_34 = (bool)0;
    bool local_35 = (bool)0;
    bool local_36 = (bool)0;
    bool local_37 = (bool)0;

    if ((p_12.kind >= FIRST_LIFE)) {
        if (hasSt_4) {
            uint _e7 = st_7.visOff;
            const float2 _e10 = actLungeOffset(p_12, st_7);
            pos = ((p_12.pos + float2(f16tof32(_e7), f16tof32((_e7) >> 16))) + _e10);
            const float _e14 = birthDur(p_12.id);
            if (((p_12.info & 15u) == 9u)) {
                local_30 = (p_12.age < _e14);
            } else {
                local_30 = false;
            }
            bool _e25 = local_30;
            if (_e25) {
                local_31 = ((st_7.look & LOOK_BORN) != 0u);
            } else {
                local_31 = false;
            }
            bool _e34 = local_31;
            if (_e34) {
                float2 _e35 = pos;
                uint _e36 = st_7.shift;
                pos = (_e35 + (float2(f16tof32(_e36), f16tof32((_e36) >> 16)) * (1.0 - smoothstep(0.85, 1.0, (p_12.age / _e14)))));
            }
            float2 _e47 = pos;
            return _e47;
        }
    } else {
        if ((p_12.kind == HUSK)) {
            local_32 = (p_12.age < 2.56);
        } else {
            local_32 = false;
        }
        bool _e57 = local_32;
        if (_e57) {
            local_33 = ((p_12.info & 15u) != 11u);
        } else {
            local_33 = false;
        }
        bool _e66 = local_33;
        if (_e66) {
            if ((st_7.id == p_12.id)) {
                local_34 = ((st_7.look & 1023u) >= FIRST_LIFE);
            } else {
                local_34 = false;
            }
            bool _e78 = local_34;
            if (_e78) {
                const float2 _e80 = deathOffset(p_12, st_7);
                const float2 _e82 = actLungeOffset(p_12, st_7);
                return ((p_12.pos + _e80) + _e82);
            }
        } else {
            if ((p_12.kind == SILT)) {
                local_35 = ((p_12.info & 15u) == 3u);
            } else {
                local_35 = false;
            }
            bool _e95 = local_35;
            if (_e95) {
                local_36 = (p_12.age < 0.4);
            } else {
                local_36 = false;
            }
            bool _e102 = local_36;
            if (_e102) {
                if ((st_7.id == p_12.id)) {
                    local_37 = ((st_7.actInfo & 15u) == 8u);
                } else {
                    local_37 = false;
                }
                bool _e114 = local_37;
                if (_e114) {
                    const float2 _e118 = wrapd((st_7.actTarget - p_12.pos));
                    float dist_2 = length(_e118);
                    if ((dist_2 < 0.75)) {
                        return (p_12.pos + (_e118 * ((0.85 * smoothstep(0.0, 1.0, (p_12.age / 0.4))) * (1.0 - smoothstep(0.6, 0.75, dist_2)))));
                    }
                }
            }
        }
    }
    return p_12.pos;
}

float2 eatenOf(Particle p_13)
{
    bool local_38 = (bool)0;
    bool local_39 = (bool)0;
    bool local_40 = (bool)0;
    float dd = (float)0;

    if (!((p_13.kind != SILT))) {
        local_38 = ((p_13.info & 15u) != 3u);
    } else {
        local_38 = true;
    }
    bool _e13 = local_38;
    if (!(_e13)) {
        local_39 = (p_13.age >= 0.4);
    } else {
        local_39 = true;
    }
    bool _e21 = local_39;
    if (_e21) {
        return float2(-1.0, 0.0);
    }
    const Sway _e26 = swayAt(p_13.id);
    if (!((_e26.id != p_13.id))) {
        local_40 = ((_e26.look & 1023u) < FIRST_LIFE);
    } else {
        local_40 = true;
    }
    bool _e39 = local_40;
    if (_e39) {
        return float2(-1.0, 0.0);
    }
    float _e45 = view.simRec;
    dd = (_e45 - _e26.simT);
    float _e49 = dd;
    float _e50 = dd;
    dd = (_e49 - (4096.0 * floor((_e50 / 4096.0))));
    float _e60 = dd;
    return float2((p_13.age / 0.4), max((_e60 - p_13.age), 0.0));
}

bool stoneGhost(Particle p_14)
{
    bool local_41 = (bool)0;
    bool local_42 = (bool)0;

    if ((p_14.kind == STONE)) {
        local_41 = ((p_14.info & 15u) == CALCIFIED);
    } else {
        local_41 = false;
    }
    bool _e12 = local_41;
    if (_e12) {
        local_42 = (p_14.age < 5.6);
    } else {
        local_42 = false;
    }
    bool _e19 = local_42;
    return _e19;
}

float calcShown(float a_6)
{
    float shown = -1.0;
    float last = -1.0;
    uint k_6 = 0u;
    bool local_43 = (bool)0;

    float _e5 = view.crumble[0].x;
    if ((_e5 < 0.0)) {
        return ((a_6 >= 1.6) ? (a_6 - 1.6) : -1.0);
    }
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_4) {
            uint _e53 = k_6;
            k_6 = (_e53 + 1u);
        }
        loop_init_4 = false;
        uint _e20 = k_6;
        if ((_e20 < 8u)) {
        } else {
            break;
        }
        {
            uint _e25 = k_6;
            float4 c_7 = view.crumble[(_e25 >> 1u)];
            uint _e32 = k_6;
            float2 r_5 = (((_e32 & 1u) == 1u) ? c_7.zw : c_7.xy);
            float _e39 = last;
            if (!((r_5.x < _e39))) {
                local_43 = ((a_6 - r_5.x) < 1.6);
            } else {
                local_43 = true;
            }
            bool _e49 = local_43;
            if (_e49) {
                break;
            }
            shown = r_5.y;
            last = r_5.x;
        }
    }
    float _e55 = shown;
    return _e55;
}

Ghost ConstructGhost(uint arg0, uint arg1, uint arg2, float arg3, float2 arg4, float arg5, float arg6, float arg7, uint arg8, bool arg9, float arg10) {
    Ghost ret = (Ghost)0;
    ret.kind = arg0;
    ret.role = arg1;
    ret.how = arg2;
    ret.t = arg3;
    ret.face = arg4;
    ret.pack = arg5;
    ret.fed = arg6;
    ret.strikeAt = arg7;
    ret.cause = arg8;
    ret.engulfed = arg9;
    ret.eat = arg10;
    return ret;
}

Ghost ghostOf(Particle p_15)
{
    Ghost gh = ConstructGhost(0u, 0u, 0u, 1.0, float2(1.0, 0.0), 0.0, 0.0, 0.0, 0u, false, 0.0);
    bool local_44 = (bool)0;
    bool local_45 = (bool)0;
    bool local_46 = (bool)0;
    bool local_47 = (bool)0;
    bool local_48 = (bool)0;
    bool local_49 = (bool)0;
    float shownAgo = -1.0;
    bool local_50 = (bool)0;

    const float2 _e16 = eatenOf(p_15);
    bool eaten = (_e16.x >= 0.0);
    const bool _e20 = stoneGhost(p_15);
    if ((p_15.kind != HUSK)) {
        local_44 = !(eaten);
    } else {
        local_44 = false;
    }
    bool _e28 = local_44;
    if (_e28) {
        local_45 = !(_e20);
    } else {
        local_45 = false;
    }
    bool _e33 = local_45;
    if (!(_e33)) {
        if ((p_15.age >= 2.56)) {
            local_47 = !(_e20);
        } else {
            local_47 = false;
        }
        bool _e44 = local_47;
        if (_e44) {
            local_48 = !(eaten);
        } else {
            local_48 = false;
        }
        bool _e49 = local_48;
        local_46 = _e49;
    } else {
        local_46 = true;
    }
    bool _e51 = local_46;
    if (!(_e51)) {
        local_49 = ((p_15.info & 15u) == 11u);
    } else {
        local_49 = true;
    }
    bool _e61 = local_49;
    if (_e61) {
        Ghost _e62 = gh;
        const Ghost ghost = _e62;
        return ghost;
    }
    if (_e20) {
        const float _e66 = calcShown(p_15.age);
        shownAgo = _e66;
        float _e67 = shownAgo;
        if ((_e67 >= 0.45)) {
            Ghost _e70 = gh;
            const Ghost ghost_1 = _e70;
            return ghost_1;
        }
    }
    const Sway _e72 = swayAt(p_15.id);
    uint k_16 = (_e72.look & 1023u);
    if (!((_e72.id != p_15.id))) {
        local_50 = (k_16 < FIRST_LIFE);
    } else {
        local_50 = true;
    }
    bool _e85 = local_50;
    if (_e85) {
        Ghost _e86 = gh;
        const Ghost ghost_2 = _e86;
        return ghost_2;
    }
    gh.how = (((p_15.info & 15u) == 3u) ? (((p_15.info & LITTER) != 0u) ? 2u : 1u) : 0u);
    uint _e110 = gh.how;
    uint _e117 = gh.how;
    const float _e123 = cellTempo(p_15.id);
    gh.t = ((p_15.age + (eaten ? _e16.y : 0.0)) / (((_e117 == 1u) ? 0.9 : ((_e110 == 2u) ? 1.152 : 1.6)) * _e123));
    gh.eat = max(_e16.x, 0.0);
    if (_e20) {
        gh.how = 3u;
        float _e140 = shownAgo;
        gh.t = min(((0.5 * min((p_15.age / 1.6), 1.0)) + ((0.5 * max(_e140, 0.0)) / 0.45)), 0.999);
    }
    float _e151 = gh.t;
    if ((_e151 >= 1.0)) {
        Ghost _e154 = gh;
        const Ghost ghost_3 = _e154;
        return ghost_3;
    }
    gh.kind = k_16;
    gh.role = ((_e72.look >> 10u) & 3u);
    uint _e163 = _e72.face;
    gh.face = float2(f16tof32(_e163), f16tof32((_e163) >> 16));
    gh.pack = _e72.pack;
    uint _e168 = _e72.fed;
    gh.fed = float2(f16tof32(_e168), f16tof32((_e168) >> 16)).x;
    gh.strikeAt = ((float(((_e72.look >> 13u) & 255u)) / 256.0) * 6.2831855);
    gh.cause = ((_e72.look >> 22u) & 15u);
    gh.engulfed = ((_e72.actInfo & 15u) == 5u);
    Ghost _e194 = gh;
    const Ghost ghost_4 = _e194;
    return ghost_4;
}

float ghostFade(uint how, float t_2)
{
    if ((how == 3u)) {
        return 0.0;
    }
    return ((how == 1u) ? smoothstep(0.25, 0.85, t_2) : smoothstep(0.5, 1.0, t_2));
}

float2 calcStage(float t_3)
{
    return float2(min((2.0 * t_3), 1.0), max(((2.0 * t_3) - 1.0), 0.0));
}

float dryShown(Particle p_16)
{
    float _e3 = view.level;
    if ((_e3 >= 1.0)) {
        return 0.0;
    }
    const float _e9 = blockAt(524288u, p_16.pos);
    float _e12 = view.level;
    return smoothstep(0.0, 0.012, (_e9 - _e12));
}

float cellRadiusWith(Particle p_17, float gSize, float gReproE, uint index_2, Sway st_8, bool hasSt_5)
{
    float size_2 = (float)0;
    bool local_51 = (bool)0;
    bool local_52 = (bool)0;

    const uint _e7 = roleOf(p_17.info);
    size_2 = (gSize * (1.0 - (0.12 * float(_e7))));
    float _e17 = view.pointSize;
    float _e18 = size_2;
    const float _e20 = detailLOD((_e17 * _e18));
    float _e21 = size_2;
    float _e22 = size_2;
    const float _e23 = packFitWith(p_17, index_2, _e22, st_8, hasSt_5);
    size_2 = (_e21 * _e23);
    if ((_e20 > 0.0)) {
        float _e27 = size_2;
        const Anim _e28 = animOfWith(p_17, gReproE, st_8, hasSt_5);
        const float _e29 = animScale(_e28);
        size_2 = (_e27 * _e29);
    }
    float _e31 = size_2;
    const float _e32 = dryShown(p_17);
    size_2 = (_e31 * (1.0 - (0.22 * _e32)));
    float _e40 = view.pointSize;
    float _e41 = size_2;
    const float _e43 = detailLOD((_e40 * _e41));
    float grow = (1.0 - _e43);
    const bool _e46 = focusPass(p_17, index_2);
    if (!(_e46)) {
        float _e48 = size_2;
        size_2 = (_e48 * 0.7);
    } else {
        uint _e53 = view.focusOn;
        if ((_e53 == 1u)) {
            float _e56 = size_2;
            size_2 = (_e56 * (1.0 + (0.12 * grow)));
        }
    }
    uint _e64 = view.memberN;
    if ((_e64 > 0u)) {
        uint _e72 = view.memberKind;
        local_51 = (p_17.kind == _e72);
    } else {
        local_51 = false;
    }
    bool _e75 = local_51;
    if (_e75) {
        const bool _e79 = isMember(p_17.id);
        local_52 = _e79;
    } else {
        local_52 = false;
    }
    bool _e81 = local_52;
    if (_e81) {
        float _e82 = size_2;
        size_2 = (_e82 * (1.0 + (0.15 * grow)));
    }
    uint _e91 = view.selId;
    if ((p_17.id == _e91)) {
        float _e93 = size_2;
        float _e94 = size_2;
        size_2 = lerp(_e93, (max(_e94, 1.2) * 1.5), grow);
    }
    float _e102 = view.pointSize;
    float _e103 = size_2;
    return max((_e102 * _e103), 0.9);
}

float bodyEdge(uint shape_1)
{
    switch(shape_1) {
        case 1u: {
            return 1564.0;
        }
        case 2u: {
            return 1689.0;
        }
        case 3u: {
            return 2151.0;
        }
        case 4u: {
            return 1563.0;
        }
        case 5u: {
            return 1824.0;
        }
        case 6u: {
            return 1627.0;
        }
        case 7u: {
            return 2792.0;
        }
        case 8u: {
            return 2537.0;
        }
        case 9u: {
            return 1644.0;
        }
        case 10u: {
            return 2351.0;
        }
        case 11u: {
            return 1825.0;
        }
        default: {
            return 1500.0;
        }
    }
}

float bodyArea(uint shape_2, float2 s_14)
{
    switch(shape_2) {
        case 1u: {
            return 0.312;
        }
        case 2u: {
            return 0.382;
        }
        case 3u: {
            return 0.34;
        }
        case 4u: {
            return 0.355;
        }
        case 5u: {
            return 0.365;
        }
        case 6u: {
            return 0.46;
        }
        case 7u: {
            return 0.405;
        }
        case 8u: {
            const float _e14 = sqr((0.33 + (s_14.x * 0.09)));
            return (0.618 - (_e14 / 1.1));
        }
        case 9u: {
            return 0.212;
        }
        case 10u: {
            return 0.315;
        }
        case 11u: {
            return 0.365;
        }
        default: {
            return 0.505;
        }
    }
}

float3 siltCol()
{
    float _e6 = view.matterGain;
    return (float3(0.3, 0.34, 0.46) * _e6);
}

float3 huskCol(Particle p_18)
{
    uint _e1 = p_18.col;
    float3 h_3 = (float4(_e1 & 0xFF, _e1 >> 8 & 0xFF, _e1 >> 16 & 0xFF, _e1 >> 24) / 255.0).xyz;
    float _e20 = view.matterGain;
    return (((lerp((h_3 * 0.6), float3(0.42, 0.28, 0.16), 0.55) * (0.25 + (p_18.energy * 0.6))) * _e20) * 1.4);
}

float crumbleAt(Particle p_19)
{
    bool local_53 = (bool)0;
    float t_4 = (float)0;
    float drawn = (float)0;
    uint k_7 = 1u;

    float a_12 = p_19.age;
    float _e6 = view.crumble[0].x;
    if (!((_e6 < 0.0))) {
        local_53 = (a_12 > 9.8);
    } else {
        local_53 = true;
    }
    bool _e15 = local_53;
    if (_e15) {
        return a_12;
    }
    float _e20 = view.crumble[0].x;
    if ((a_12 < _e20)) {
        return -1.0;
    }
    float _e27 = view.crumble[0].y;
    t_4 = _e27;
    float _e33 = view.crumble[0].x;
    drawn = _e33;
    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e61 = k_7;
            k_7 = (_e61 + 1u);
        }
        loop_init_5 = false;
        uint _e37 = k_7;
        if ((_e37 < 8u)) {
        } else {
            break;
        }
        {
            uint _e42 = k_7;
            float4 c_8 = view.crumble[(_e42 >> 1u)];
            uint _e49 = k_7;
            float2 r_6 = (((_e49 & 1u) == 1u) ? c_8.zw : c_8.xy);
            if ((r_6.x >= a_12)) {
                float _e57 = t_4;
                return _e57;
            }
            t_4 = r_6.y;
            drawn = r_6.x;
        }
    }
    float _e63 = t_4;
    float _e64 = drawn;
    float _e69 = view.crumble[0].x;
    return max(_e63, (a_12 - ((_e64 - _e69) / 7.0)));
}

uint grainKind(uint id_8, bool reef, bool framboid)
{
    if (framboid) {
        return 0u;
    }
    const float _e6 = renderHash((id_8 ^ 2654435769u));
    return (reef ? ((_e6 < 0.3) ? 4u : ((_e6 < 0.55) ? 6u : ((_e6 < 0.75) ? 3u : ((_e6 < 0.88) ? 5u : 7u)))) : ((_e6 < 0.35) ? 0u : ((_e6 < 0.55) ? 1u : ((_e6 < 0.67) ? 2u : ((_e6 < 0.82) ? 3u : ((_e6 < 0.88) ? 4u : ((_e6 < 0.93) ? 5u : ((_e6 < 0.97) ? 6u : 7u))))))));
}

float2 grainSeed(uint id_9)
{
    const uint _e1 = pcgHash(id_9);
    const uint _e5 = pcgHash(id_9);
    return (float2(float((_e1 & 65535u)), float((_e5 >> 16u))) / (65536.0).xx);
}

float3 grainColor(uint id_10, bool reef_1, bool framboid_1, float3 tint)
{
    float3 base_1 = (float3)0;
    float3 mc = (0.0).xxx;
    float3 col = (float3)0;

    base_1 = tint;
    if (!(framboid_1)) {
        const float _e8 = renderHash((id_10 ^ 2246822507u));
        const uint _e12 = grainKind(id_10, reef_1, framboid_1);
        switch(_e12) {
            case 0u: {
                mc = ((_e8 > 0.9) ? float3(0.82, 0.62, 0.64) : ((_e8 > 0.6) ? float3(0.56, 0.48, 0.41) : float3(0.74, 0.75, 0.73)));
                break;
            }
            case 1u: {
                mc = ((_e8 > 0.6) ? float3(0.95, 0.85, 0.64) : float3(0.95, 0.55, 0.42));
                break;
            }
            case 2u: {
                mc = ((_e8 > 0.85) ? float3(0.28, 0.15, 0.12) : ((_e8 > 0.5) ? float3(0.18, 0.26, 0.15) : float3(0.16, 0.18, 0.17)));
                break;
            }
            case 3u: {
                mc = ((_e8 > 0.85) ? float3(0.9, 0.56, 0.32) : ((_e8 > 0.55) ? float3(0.76, 0.75, 0.72) : float3(0.92, 0.78, 0.55)));
                break;
            }
            case 4u: {
                mc = ((_e8 > 0.7) ? float3(1.0, 0.8, 0.74) : float3(1.0, 0.95, 0.85));
                break;
            }
            case 5u: {
                mc = ((_e8 > 0.6) ? float3(0.9, 0.85, 0.55) : float3(0.74, 0.9, 0.84));
                break;
            }
            case 6u: {
                mc = ((_e8 > 0.6) ? float3(0.9, 0.7, 0.54) : float3(0.98, 0.9, 0.78));
                break;
            }
            case 7u: {
                mc = float3(0.84, 0.87, 0.87);
                break;
            }
            default: {
                break;
            }
        }
        float3 _e115 = mc;
        float3 _e116 = base_1;
        base_1 = lerp(_e115, _e116, (reef_1 ? 0.3 : 0.0));
    }
    float3 _e121 = base_1;
    float _e124 = view.matterGain;
    col = ((_e121 * _e124) * 1.1);
    if (!(framboid_1)) {
        float3 _e130 = col;
        float3 _e137 = col;
        col = max(lerp((dot(_e130, float3(0.3, 0.5, 0.2))).xxx, _e137, 1.5), (0.0).xxx);
    }
    const float2 _e143 = grainSeed(id_10);
    float sx = _e143.x;
    float3 _e145 = col;
    return (_e145 * (!(framboid_1) ? (0.85 + (0.3 * sx)) : (0.75 + (0.5 * sx))));
}

float grainRadius(uint id_11, bool framboid_2)
{
    const float _e4 = renderHash((id_11 + 77u));
    return (0.2 * (framboid_2 ? 0.5 : (0.8 + (0.4 * _e4))));
}

float crumbleR(Particle p_20)
{
    const float _e7 = grainRadius(p_20.id, ((p_20.info & 15u) == 13u));
    float _e10 = view.ppu;
    return max((_e7 * _e10), 1.5);
}

float sunAt(float2 wp_1)
{
    uint _e3 = view.flags;
    if (((_e3 & 1u) == 0u)) {
        return 0.0;
    }
    float _e12 = view.sun.y;
    float _e16 = view.sun.y;
    float2 _e21 = view.world;
    float _e25 = view.sun.w;
    float4 _e28[4] = view.tide;
    float4 _e31 = view.tidePh;
    const float _e32 = tideAt(wp_1, _e21, _e25, _e28, _e31);
    float _e37 = view.sun.x;
    float _e43 = view.sun.z;
    float base_2 = ((_e12 + (((1.0 - _e16) * _e32) * _e37)) * _e43);
    float4 _e47 = view.lamp;
    float2 _e50 = view.world;
    const float _e51 = lampOf(wp_1, _e47, _e50);
    const float _e52 = withLamp(base_2, _e51);
    float _e56 = view.sun.y;
    const float _e57 = litR(_e52, _e56);
    return clamp(_e57, 0.0, 1.2);
}

float sparkSun(Particle p_21)
{
    const float _e2 = sunAt(p_21.pos);
    const float _e6 = renderHash((p_21.id + 89u));
    return ((_e6 <= 0.3) ? _e2 : 0.0);
}

float2 sparkRock(uint id_12)
{
    const float _e3 = renderHash((id_12 + 101u));
    const float _e6 = renderHash((id_12 + 131u));
    const float _e9 = renderHash((id_12 + 151u));
    const float _e12 = renderHash((id_12 + 171u));
    float4 h_4 = float4(_e3, _e6, _e9, _e12);
    float _e16 = view.time;
    float2 a_13 = (((0.0015339808 * _e16) * floor((float2(700.0, 900.0) + (1100.0 * h_4.xy)))) + (6.2831855 * h_4.zw));
    return float2(sin(a_13.x), cos(a_13.y));
}

float sparkle(Particle p_22)
{
    const float _e1 = sparkSun(p_22);
    if ((_e1 <= 0.02)) {
        return 0.0;
    }
    const float2 _e6 = sparkRock(p_22.id);
    return (((6.0 * _e1) * pow(max(_e6.x, 0.0), 24.0)) * (0.6 + (0.4 * _e6.y)));
}

Sprite ConstructSprite(float3 arg0, uint arg1, float arg2, float arg3, uint arg4, float3 arg5, Anim arg6, Ghost arg7) {
    Sprite ret = (Sprite)0;
    ret.col = arg0;
    ret.shape = arg1;
    ret.px = arg2;
    ret.swim = arg3;
    ret.kind = arg4;
    ret.live = arg5;
    ret.anim = arg6;
    ret.ghost = arg7;
    return ret;
}

Sprite spriteOfWith(Particle p_23, uint ii_1, Sway st_9, bool hasSt_6)
{
    float size_3 = 1.0;
    float3 col_1 = (float3)0;
    float3 live = (0.0).xxx;
    uint shape_3 = 0u;
    float swim_1 = 0.0;
    uint kind = (uint)0;
    Anim a_7 = ConstructAnim(1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 99.0, 0.0, false, false);
    float ct = 99.0;
    bool local_54 = (bool)0;
    bool local_55 = (bool)0;
    bool local_56 = (bool)0;
    bool local_57 = (bool)0;
    bool local_58 = (bool)0;
    bool local_59 = (bool)0;
    float b_4 = (float)0;
    bool local_60 = (bool)0;
    bool local_61 = (bool)0;
    bool local_62 = (bool)0;
    bool local_63 = (bool)0;
    bool local_64 = (bool)0;
    float iceN = 0.0;
    bool local_65 = (bool)0;
    bool local_66 = (bool)0;
    bool local_67 = (bool)0;
    bool local_68 = (bool)0;
    bool local_69 = (bool)0;
    bool local_70 = (bool)0;

    uint k_17 = p_23.kind;
    kind = k_17;
    const Ghost _e28 = ghostOf(p_23);
    uint cause = (p_23.info & 15u);
    if ((k_17 == SILT)) {
        if (!((cause == 7u))) {
            local_55 = (cause == 13u);
        } else {
            local_55 = true;
        }
        bool _e46 = local_55;
        local_54 = _e46;
    } else {
        local_54 = false;
    }
    bool _e48 = local_54;
    if (_e48) {
        const float _e49 = crumbleAt(p_23);
        ct = _e49;
    }
    float _e50 = ct;
    if (!((_e50 < 0.0))) {
        if ((k_17 == STONE)) {
            local_57 = (_e28.kind == 0u);
        } else {
            local_57 = false;
        }
        bool _e64 = local_57;
        local_56 = _e64;
    } else {
        local_56 = true;
    }
    bool _e66 = local_56;
    if (_e66) {
        float3 _e70 = live;
        Anim _e71 = a_7;
        const Sprite sprite = ConstructSprite((0.0).xxx, 14u, 0.0, 0.0, k_17, _e70, _e71, _e28);
        return sprite;
    }
    if (!((k_17 >= FIRST_LIFE))) {
        local_58 = (_e28.kind != 0u);
    } else {
        local_58 = true;
    }
    bool _e84 = local_58;
    if (_e84) {
        bool dead = (_e28.kind != 0u);
        kind = (dead ? _e28.kind : k_17);
        uint _e91 = kind;
        Genome g_8 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e91*224+0+0)), asuint(genomes.Load4(_e91*224+0+16)), asuint(genomes.Load4(_e91*224+0+32))), asuint(genomes.Load4(_e91*224+48)), asfloat(genomes.Load(_e91*224+64)), asfloat(genomes.Load(_e91*224+68)), asfloat(genomes.Load(_e91*224+72)), asfloat(genomes.Load(_e91*224+76)), asfloat(genomes.Load(_e91*224+80)), asfloat(genomes.Load(_e91*224+84)), asfloat(genomes.Load(_e91*224+88)), asfloat(genomes.Load(_e91*224+92)), asfloat(genomes.Load(_e91*224+96)), asfloat(genomes.Load(_e91*224+100)), asfloat(genomes.Load(_e91*224+104)), asfloat(genomes.Load(_e91*224+108)), asfloat(genomes.Load(_e91*224+112)), asfloat(genomes.Load(_e91*224+116)), asfloat(genomes.Load(_e91*224+120)), asfloat(genomes.Load(_e91*224+124)), asfloat(genomes.Load(_e91*224+128)), asfloat(genomes.Load(_e91*224+132)), asfloat(genomes.Load(_e91*224+136)), asfloat(genomes.Load(_e91*224+140)), asfloat(genomes.Load(_e91*224+144)), asfloat(genomes.Load(_e91*224+148)), asfloat(genomes.Load(_e91*224+152)), asuint(genomes.Load(_e91*224+156)), asuint(genomes.Load(_e91*224+160)), asuint(genomes.Load(_e91*224+164)), asfloat(genomes.Load(_e91*224+168)), asuint(genomes.Load(_e91*224+172)), asfloat(genomes.Load(_e91*224+176)), asfloat(genomes.Load(_e91*224+180)), asfloat(genomes.Load(_e91*224+184)), asfloat(genomes.Load(_e91*224+188)), asfloat(genomes.Load4(_e91*224+192)), asfloat(genomes.Load4(_e91*224+208)));
        const uint _e96 = roleOf(p_23.info);
        size_3 = (g_8.size * (1.0 - (0.12 * float((dead ? _e28.role : _e96)))));
        float _e107 = view.pointSize;
        float _e108 = size_3;
        const float _e110 = detailLOD((_e107 * _e108));
        if (!(dead)) {
            local_59 = (cause == CYST);
        } else {
            local_59 = false;
        }
        bool _e118 = local_59;
        a_7.sleep = float(_e118);
        a_7.fed = (p_23.energy / max(g_8.reproE, 0.01));
        if (dead) {
            float _e126 = size_3;
            float _e128 = size_3;
            const float _e129 = packRoom(_e28.pack, _e128);
            size_3 = (_e126 * _e129);
            float _e131 = size_3;
            size_3 = (_e131 * (1.0 - smoothstep(0.0, 1.0, _e28.eat)));
            a_7.fed = _e28.fed;
        } else {
            float _e141 = size_3;
            float _e142 = size_3;
            const float _e143 = packFitWith(p_23, ii_1, _e142, st_9, hasSt_6);
            size_3 = (_e141 * _e143);
            if ((_e110 > 0.0)) {
                const Anim _e148 = animOfWith(p_23, g_8.reproE, st_9, hasSt_6);
                a_7 = _e148;
            }
            float _e149 = size_3;
            Anim _e150 = a_7;
            const float _e151 = animScale(_e150);
            size_3 = (_e149 * _e151);
        }
        float sleep = a_7.sleep;
        swim_1 = (min(g_8.swim, 1.0) * (1.0 - sleep));
        float _e162 = a_7.fed;
        float e_1 = clamp(_e162, 0.0, 1.4);
        b_4 = lerp((0.35 + (0.65 * e_1)), 0.62, sleep);
        const float _e173 = thermoOf(g_8);
        uint4 _e176 = asuint(intent.Load4(ii_1*16));
        uint4 it_3 = (dead ? (4294967295u).xxxx : _e176);
        const float _e181 = waterTempAt(p_23.pos);
        const float _e182 = thermoOf(g_8);
        if ((it_3.w != NONE)) {
            local_60 = (it_3.w != it_3.z);
        } else {
            local_60 = false;
        }
        bool _e198 = local_60;
        float warmth_1 = (_e181 + ((4.0 * _e182) * (1.0 + (0.5 * (float((it_3.z != NONE)) + float(_e198))))));
        const Thermal _e211 = thermalState(g_8, warmth_1, 0.25, 1.25, 0.5, 0.6);
        if (!(_e211.torpid)) {
            float _e214 = b_4;
            float _e229 = view.anim;
            b_4 = (_e214 * (1.0 + (((((1.0 - sleep) * (1.0 - (dead ? _e28.t : 0.0))) * g_8.pulse) * 0.6) * sin(((_e229 * (0.8 + (g_8.pulse * 4.0))) + (float(naga_mod(p_23.id, 1024u)) * 0.37))))));
        }
        if (!(dead)) {
            if (!((cause == 9u))) {
                local_62 = (cause == WOKE);
            } else {
                local_62 = true;
            }
            bool _e259 = local_62;
            local_61 = _e259;
        } else {
            local_61 = false;
        }
        bool _e261 = local_61;
        if (_e261) {
            float _e262 = b_4;
            bool _e271 = a_7.born;
            bool _e276 = a_7.seen;
            b_4 = (_e262 * (1.0 + (max(0.0, (1.0 - (p_23.age * 2.5))) * lerp(1.2, (_e271 ? 0.35 : 0.0), (_e276 ? _e110 : 0.0)))));
        }
        if (!(dead)) {
            local_63 = (cause == 8u);
        } else {
            local_63 = false;
        }
        bool _e291 = local_63;
        if (_e291) {
            float _e292 = b_4;
            const float _e295 = birthDur(p_23.id);
            b_4 = (_e292 * (1.0 + (2.0 * max(0.0, (1.0 - (p_23.age / _e295))))));
        }
        uint _e306 = p_23.col;
        col_1 = (float4(_e306 & 0xFF, _e306 >> 8 & 0xFF, _e306 >> 16 & 0xFF, _e306 >> 24) / 255.0).xyz;
        float3 _e309 = col_1;
        float3 _e314 = col_1;
        col_1 = lerp(_e309, ((float3(0.62, 0.66, 0.74) * dot(_e314, float3(0.3, 0.5, 0.2))) * 1.6), (0.5 * sleep));
        const bool _e326 = iceShownAny();
        float _e329 = view.level;
        if (!((_e329 < 1.0))) {
            local_64 = _e326;
        } else {
            local_64 = true;
        }
        bool _e336 = local_64;
        if (_e336) {
            const float _e337 = dryShown(p_23);
            if (_e326) {
                const float _e341 = iceShownAt(p_23.pos);
                iceN = smoothstep(0.35, 0.65, _e341);
            }
            float3 _e345 = col_1;
            float l_2 = dot(_e345, float3(0.3, 0.5, 0.2));
            float3 _e351 = col_1;
            col_1 = lerp(_e351, (float3(0.55, 0.38, 0.22) * (0.45 + (0.6 * l_2))), (0.85 * _e337));
            float _e364 = b_4;
            b_4 = (_e364 * (1.0 - (0.5 * _e337)));
            float _e370 = size_3;
            size_3 = (_e370 * (1.0 - (0.22 * _e337)));
            float3 _e376 = col_1;
            float _e386 = iceN;
            col_1 = lerp(_e376, (float3(0.8, 0.9, 1.0) * (0.85 + (0.5 * l_2))), (0.8 * _e386));
            float _e390 = b_4;
            float _e391 = iceN;
            b_4 = (_e390 * (1.0 + (0.15 * _e391)));
        }
        if (_e211.torpid) {
            float3 _e398 = col_1;
            float3 _e403 = col_1;
            col_1 = lerp(_e398, (float3(0.55, 0.7, 0.95) * dot(_e403, (0.33).xxx)), 0.5);
            float _e410 = b_4;
            b_4 = (_e410 * 0.6);
        }
        float3 _e413 = col_1;
        float3 _e418 = col_1;
        col_1 = lerp(_e413, (float3(1.0, 0.96, 0.9) * max(0.45, dot(_e418, float3(0.3, 0.5, 0.2)))), (0.6 * smoothstep(0.3, 1.0, _e211.x)));
        float3 _e434 = col_1;
        float3 _e435 = col_1;
        col_1 = lerp(_e434, ((_e435 * float3(1.25, 0.92, 0.72)) + float3(0.12, 0.04, 0.0)), (0.7 * _e173));
        float3 _e449 = col_1;
        float _e450 = b_4;
        float _e453 = view.pointGain;
        col_1 = (_e449 * (_e450 * _e453));
        if (dead) {
            float t_9 = _e28.t;
            if ((_e28.how == 1u)) {
                float flare = sin((3.1415927 * min((t_9 / 0.3), 1.0)));
                float _e467 = size_3;
                size_3 = (_e467 * (1.0 + (0.15 * flare)));
                float3 _e473 = col_1;
                col_1 = (_e473 * (1.0 + (0.9 * flare)));
            } else {
                if ((_e28.how == 3u)) {
                    const float2 _e482 = calcStage(t_9);
                    uint _e486 = p_23.col;
                    const float3 _e489 = grainColor(p_23.id, true, false, (float4(_e486 & 0xFF, _e486 >> 8 & 0xFF, _e486 >> 16 & 0xFF, _e486 >> 24) / 255.0).xyz);
                    float3 stoneRgb = (_e489 * 0.9);
                    float3 _e492 = col_1;
                    col_1 = (lerp(_e492, stoneRgb, smoothstep(0.08, 0.92, _e482.x)) * (1.0 - smoothstep(0.0, 1.0, _e482.y)));
                    float _e505 = size_3;
                    const float _e508 = grainRadius(p_23.id, false);
                    size_3 = lerp(_e505, ((_e508 * 0.65) / 0.085), smoothstep(0.08, 0.92, _e482.x));
                } else {
                    float3 _e518 = col_1;
                    float l_3 = dot(_e518, float3(0.3, 0.5, 0.2));
                    float3 _e524 = col_1;
                    col_1 = (lerp(_e524, ((l_3).xxx * float3(1.05, 0.92, 0.75)), (0.65 * smoothstep(0.0, 0.8, t_9))) * lerp(1.0, 0.55, t_9));
                    float _e541 = size_3;
                    size_3 = (_e541 * lerp(1.0, ((_e28.how == 2u) ? 0.6 : 0.85), smoothstep(0.0, 1.0, t_9)));
                }
            }
            float3 _e554 = col_1;
            live = _e554;
            const float _e556 = ghostFade(_e28.how, t_9);
            float3 _e557 = col_1;
            const float3 _e558 = huskCol(p_23);
            col_1 = lerp(_e557, _e558, _e556);
            float _e560 = size_3;
            size_3 = lerp(_e560, 0.62, _e556);
        }
    } else {
        if ((k_17 == SILT)) {
            if (!((cause == 3u))) {
                local_66 = (cause == 4u);
            } else {
                local_66 = true;
            }
            bool _e575 = local_66;
            local_65 = _e575;
        } else {
            local_65 = false;
        }
        bool _e577 = local_65;
        if (_e577) {
            const float _e582 = cellTempo(p_23.id);
            local_67 = (p_23.age < (0.6 * _e582));
        } else {
            local_67 = false;
        }
        bool _e587 = local_67;
        if (_e587) {
            const float _e590 = cellTempo(p_23.id);
            float t_10 = (p_23.age / (0.6 * _e590));
            shape_3 = 12u;
            size_3 = lerp(0.62, 0.32, t_10);
            const float3 _e598 = huskCol(p_23);
            const float3 _e599 = siltCol();
            col_1 = lerp(_e598, _e599, t_10);
        } else {
            float _e601 = ct;
            if ((_e601 < 1.8)) {
                float _e604 = ct;
                float u_7 = (_e604 / 1.8);
                shape_3 = 14u;
                const float _e608 = crumbleR(p_23);
                float _e611 = view.pointSize;
                size_3 = lerp((_e608 / _e611), 0.4, smoothstep(0.35, 1.0, u_7));
                uint _e626 = p_23.col;
                const float3 _e629 = grainColor(p_23.id, ((p_23.info & CRUMB_REEF) != 0u), (cause == 13u), (float4(_e626 & 0xFF, _e626 >> 8 & 0xFF, _e626 >> 16 & 0xFF, _e626 >> 24) / 255.0).xyz);
                const float3 _e630 = siltCol();
                col_1 = lerp(_e629, _e630, smoothstep(0.3, 1.0, u_7));
            } else {
                if ((k_17 == SILT)) {
                    const float2 _e639 = eatenOf(p_23);
                    local_68 = (_e639.x >= 0.0);
                } else {
                    local_68 = false;
                }
                bool _e644 = local_68;
                if (_e644) {
                    const float2 _e645 = eatenOf(p_23);
                    float ex = _e645.x;
                    size_3 = (0.62 * (1.0 - smoothstep(0.0, 1.0, ex)));
                    shape_3 = 12u;
                    uint _e655 = p_23.col;
                    float3 h_5 = (float4(_e655 & 0xFF, _e655 >> 8 & 0xFF, _e655 >> 16 & 0xFF, _e655 >> 24) / 255.0).xyz;
                    float _e670 = view.matterGain;
                    col_1 = (((lerp((h_5 * 0.6), float3(0.42, 0.28, 0.16), 0.55) * 0.55) * _e670) * 1.4);
                } else {
                    if ((k_17 == SILT)) {
                        size_3 = 0.4;
                        const float3 _e677 = siltCol();
                        float _e680 = view.pointSize;
                        float _e681 = size_3;
                        col_1 = (_e677 * lerp(0.85, 1.0, smoothstep(0.5, 2.0, (_e680 * _e681))));
                        float3 _e690 = col_1;
                        const float _e691 = sparkle(p_23);
                        float _e694 = view.pointSize;
                        float _e695 = size_3;
                        col_1 = (_e690 * (1.0 + (_e691 * (1.0 - smoothstep(1.5, 4.0, (_e694 * _e695))))));
                    } else {
                        float fresh = smoothstep(0.0, 0.3, p_23.age);
                        size_3 = (((cause == 11u) ? 0.42 : 0.62) * lerp(0.4, 1.0, fresh));
                        shape_3 = 12u;
                        const float3 _e720 = huskCol(p_23);
                        col_1 = (_e720 * fresh);
                    }
                }
            }
        }
    }
    float _e724 = view.pointSize;
    float _e725 = size_3;
    const float _e727 = detailLOD((_e724 * _e725));
    float grow_1 = (1.0 - _e727);
    const bool _e730 = focusPass(p_23, ii_1);
    if (!(_e730)) {
        float3 _e732 = col_1;
        float l_4 = dot(_e732, float3(0.3, 0.5, 0.2));
        float3 _e739 = col_1;
        float _e744 = view.mute;
        col_1 = (lerp((l_4).xxx, _e739, 0.1) * _e744);
        float3 _e746 = live;
        float3 _e753 = live;
        float _e758 = view.mute;
        live = (lerp((dot(_e746, float3(0.3, 0.5, 0.2))).xxx, _e753, 0.1) * _e758);
        float _e760 = size_3;
        size_3 = (_e760 * 0.7);
    } else {
        uint _e765 = view.focusOn;
        if ((_e765 == 1u)) {
            float3 _e768 = col_1;
            col_1 = (_e768 * 1.6);
            float3 _e771 = live;
            live = (_e771 * 1.6);
            float _e774 = size_3;
            size_3 = (_e774 * (1.0 + (0.12 * grow_1)));
        }
    }
    uint _e782 = view.memberN;
    if ((_e782 > 0u)) {
        uint _e789 = view.memberKind;
        local_69 = (k_17 == _e789);
    } else {
        local_69 = false;
    }
    bool _e792 = local_69;
    if (_e792) {
        const bool _e796 = isMember(p_23.id);
        local_70 = _e796;
    } else {
        local_70 = false;
    }
    bool _e798 = local_70;
    if (_e798) {
        float3 _e799 = col_1;
        float3 _e804 = col_1;
        float _e815 = view.time;
        col_1 = (lerp(_e799, (float3(1.0, 0.97, 0.9) * max(1.0, dot(_e804, (0.33).xxx))), 0.35) * (1.25 + (0.2 * sin((_e815 * 4.0)))));
        float _e824 = size_3;
        size_3 = (_e824 * (1.0 + (0.15 * grow_1)));
    }
    uint _e833 = view.selId;
    if ((p_23.id == _e833)) {
        float3 _e835 = col_1;
        col_1 = ((_e835 * 1.5) + (0.5).xxx);
        float3 _e841 = live;
        live = ((_e841 * 1.5) + (0.5).xxx);
        float _e847 = size_3;
        float _e848 = size_3;
        size_3 = lerp(_e847, (max(_e848, 1.2) * 1.5), grow_1);
    }
    float3 _e854 = col_1;
    uint _e855 = shape_3;
    float _e858 = view.pointSize;
    float _e859 = size_3;
    float _e863 = swim_1;
    uint _e864 = kind;
    float3 _e865 = live;
    Anim _e866 = a_7;
    const Sprite sprite_1 = ConstructSprite(_e854, _e855, max((_e858 * _e859), 0.9), _e863, _e864, _e865, _e866, _e28);
    return sprite_1;
}

bool bondTail(uint k_8, uint info_3)
{
    bool local_71 = (bool)0;
    bool local_72 = (bool)0;
    bool local_73 = (bool)0;

    uint _e6 = asuint(genomes.Load(0+48+k_8*224));
    if ((_e6 < 2147483648u)) {
        float _e14 = asfloat(genomes.Load(176+k_8*224));
        local_71 = (_e14 > 0.15);
    } else {
        local_71 = false;
    }
    bool _e18 = local_71;
    if (_e18) {
        float _e25 = asfloat(genomes.Load(0+208+k_8*224));
        local_72 = (_e25 > 0.0);
    } else {
        local_72 = false;
    }
    bool _e29 = local_72;
    if (_e29) {
        const uint _e32 = orderOf(info_3);
        local_73 = (_e32 == 2u);
    } else {
        local_73 = false;
    }
    bool _e36 = local_73;
    return _e36;
}

uint bondKindOf(uint kp, uint kq, uint infoP, uint infoQ)
{
    bool local_74 = (bool)0;
    bool local_75 = (bool)0;
    uint m = (uint)0;
    bool local_76 = (bool)0;
    bool local_77 = (bool)0;
    uint k_9 = (uint)0;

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
        local_74 = _e34;
    } else {
        local_74 = true;
    }
    bool _e36 = local_74;
    if (!(_e36)) {
        const bool _e40 = bondTail(kq, infoQ);
        local_75 = _e40;
    } else {
        local_75 = true;
    }
    bool _e42 = local_75;
    if (_e42) {
        float _e49 = asfloat(genomes.Load(0+192+kp*224));
        return ((_e49 > 0.0) ? BOND_STALK : BOND_HYPHA);
    }
    m = ((tight > 0.25) ? 2u : 0u);
    Genome _e61 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(kp*224+0+0)), asuint(genomes.Load4(kp*224+0+16)), asuint(genomes.Load4(kp*224+0+32))), asuint(genomes.Load4(kp*224+48)), asfloat(genomes.Load(kp*224+64)), asfloat(genomes.Load(kp*224+68)), asfloat(genomes.Load(kp*224+72)), asfloat(genomes.Load(kp*224+76)), asfloat(genomes.Load(kp*224+80)), asfloat(genomes.Load(kp*224+84)), asfloat(genomes.Load(kp*224+88)), asfloat(genomes.Load(kp*224+92)), asfloat(genomes.Load(kp*224+96)), asfloat(genomes.Load(kp*224+100)), asfloat(genomes.Load(kp*224+104)), asfloat(genomes.Load(kp*224+108)), asfloat(genomes.Load(kp*224+112)), asfloat(genomes.Load(kp*224+116)), asfloat(genomes.Load(kp*224+120)), asfloat(genomes.Load(kp*224+124)), asfloat(genomes.Load(kp*224+128)), asfloat(genomes.Load(kp*224+132)), asfloat(genomes.Load(kp*224+136)), asfloat(genomes.Load(kp*224+140)), asfloat(genomes.Load(kp*224+144)), asfloat(genomes.Load(kp*224+148)), asfloat(genomes.Load(kp*224+152)), asuint(genomes.Load(kp*224+156)), asuint(genomes.Load(kp*224+160)), asuint(genomes.Load(kp*224+164)), asfloat(genomes.Load(kp*224+168)), asuint(genomes.Load(kp*224+172)), asfloat(genomes.Load(kp*224+176)), asfloat(genomes.Load(kp*224+180)), asfloat(genomes.Load(kp*224+184)), asfloat(genomes.Load(kp*224+188)), asfloat(genomes.Load4(kp*224+192)), asfloat(genomes.Load4(kp*224+208)));
    const uint _e63 = choosePlan(_e61, 0u);
    if (!((_e63 == 3u))) {
        local_76 = (_e63 == 5u);
    } else {
        local_76 = true;
    }
    bool _e72 = local_76;
    if (!(_e72)) {
        local_77 = (_e63 == 6u);
    } else {
        local_77 = true;
    }
    bool _e79 = local_77;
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
    k_9 = naga_mod(_e119, countbits(_e120));
    uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
    bool loop_init_6 = true;
    while(true) {
        if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
        loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
        if (!loop_init_6) {
            uint _e133 = k_9;
            k_9 = (_e133 - 1u);
        }
        loop_init_6 = false;
        uint _e124 = k_9;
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

uint bondSp(uint k_10)
{
    uint _e5 = asuint(focus.Load((65568u + k_10)*4));
    return _e5;
}

uint bondKind(Particle p_24, Particle q_13)
{
    bool local_78 = (bool)0;
    bool local_79 = (bool)0;
    bool local_80 = (bool)0;

    float _e4 = view.bond;
    if ((_e4 >= 0.0)) {
        float _e9 = view.bond;
        return min(naga_f2u32(_e9), 7u);
    }
    if ((p_24.kind != q_13.kind)) {
        const uint _e20 = bondKindOf(p_24.kind, q_13.kind, p_24.info, q_13.info);
        return _e20;
    }
    const uint _e22 = bondSp(p_24.kind);
    uint own_1 = (_e22 & 255u);
    if ((own_1 != BOND_WALL)) {
        local_78 = ((_e22 & 256u) != 0u);
    } else {
        local_78 = false;
    }
    bool _e34 = local_78;
    if (_e34) {
        const uint _e38 = orderOf(p_24.info);
        if (!((_e38 == 2u))) {
            const uint _e45 = orderOf(q_13.info);
            local_80 = (_e45 == 2u);
        } else {
            local_80 = true;
        }
        bool _e49 = local_80;
        local_79 = _e49;
    } else {
        local_79 = false;
    }
    bool _e51 = local_79;
    if (_e51) {
        return ((_e22 >> 9u) & 7u);
    }
    return own_1;
}

bool neckKind(uint own, uint k_11, Particle q_14)
{
    bool local_81 = (bool)0;
    bool local_82 = (bool)0;
    bool local_83 = (bool)0;
    bool local_84 = (bool)0;

    float _e5 = view.bond;
    if ((_e5 < 0.0)) {
        local_81 = (own != BOND_WALL);
    } else {
        local_81 = false;
    }
    bool _e13 = local_81;
    if (_e13) {
        const uint _e16 = bondSp(k_11);
        local_82 = ((_e16 & 256u) != 0u);
    } else {
        local_82 = false;
    }
    bool _e22 = local_82;
    if (_e22) {
        const uint _e26 = orderOf(q_14.info);
        local_83 = (_e26 == 2u);
    } else {
        local_83 = false;
    }
    bool tail = local_83;
    if (!(tail)) {
        local_84 = (((NECK_KINDS >> own) & 1u) != 0u);
    } else {
        local_84 = false;
    }
    bool _e41 = local_84;
    return _e41;
}

float outlineReach(uint kind_1, uint plan, float2 s_15, float aspect, float2 h, float2 way, float calcify_13)
{
    float r = (float)0;
    float2 mr = (float2)0;
    bool local_85 = (bool)0;
    uint ch = 0u;
    uint k_12 = 0u;
    uint k_13 = 0u;

    const float2 _e7 = localPoint(way, h);
    float2 m_3 = (_e7 * float2((1.0 / aspect), aspect));
    float mm = max(length(m_3), 0.05);
    r = clamp((1.3 / mm), 0.3, 3.0);
    if (SHAPE_ATLAS) {
        mr = m_3;
        if (!((plan == 0u))) {
            local_85 = (plan > 11u);
        } else {
            local_85 = true;
        }
        bool _e31 = local_85;
        if (_e31) {
            float _e34 = view.anim;
            float turn = ((_e34 * 0.23) / (3.0 + floor((s_15.x * 3.0))));
            float2 cs = float2(cos(turn), sin(turn));
            mr = float2(((m_3.x * cs.x) - (m_3.y * cs.y)), ((m_3.x * cs.y) + (m_3.y * cs.x)));
        }
        uint2 tile = uint2(naga_mod(kind_1, SHAPE_COLS), naga_div(kind_1, SHAPE_COLS));
        float2 tileBase = float2((tile * SHAPE_TILE));
        uint4 _e74 = shapePlans.Load(int3(tile, int(0)));
        uint plans_1 = _e74.x;
        if ((((plans_1 >> 8u) & 255u) == plan)) {
            ch = 1u;
        }
        if ((((plans_1 >> 16u) & 255u) == plan)) {
            ch = 2u;
        }
        if ((((plans_1 >> 24u) & 255u) == plan)) {
            ch = 3u;
        }
        uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
        bool loop_init_7 = true;
        while(true) {
            if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
            loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
            if (!loop_init_7) {
                uint _e138 = k_12;
                k_12 = (_e138 + 1u);
            }
            loop_init_7 = false;
            uint _e98 = k_12;
            if ((_e98 < 3u)) {
            } else {
                break;
            }
            {
                float2 _e101 = mr;
                float _e102 = r;
                float2 p_26 = (_e101 * _e102);
                float2 inTile = clamp(p_26, (-1.2304688).xx, (1.2304688).xx);
                float2 at = ((tileBase + ((((inTile / (1.25).xx) * 0.5) + (0.5).xx) * 64.0)) * 0.00048828125);
                float4 v_11 = shapeTex.SampleLevel(shapeSamp, at, 0.0);
                uint _e124 = ch;
                float sd_2 = (v_11[min(uint(_e124), 3u)] + length((p_26 - inTile)));
                float _e129 = r;
                r = clamp((_e129 - (max(sd_2, 0.0) / mm)), 0.15, 3.0);
            }
        }
    } else {
        uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
        bool loop_init_8 = true;
        while(true) {
            if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
            loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
            if (!loop_init_8) {
                uint _e160 = k_13;
                k_13 = (_e160 + 1u);
            }
            loop_init_8 = false;
            uint _e142 = k_13;
            if ((_e142 < 3u)) {
            } else {
                break;
            }
            {
                float _e145 = r;
                float _e149 = view.anim;
                const float _e150 = bodySD((m_3 * _e145), plan, s_15, _e149, calcify_13);
                float _e151 = r;
                r = clamp((_e151 - (max(_e150, 0.0) / mm)), 0.15, 3.0);
            }
        }
    }
    float _e162 = r;
    return _e162;
}

uint contactWord(float2 way_1, float t_5, float push, bool kin)
{
    const float _e6 = atan2z(way_1.y, way_1.x);
    uint a_14 = (naga_f2u32((frac((_e6 / 6.2831855)) * 4096.0)) & 4095u);
    return ((((2147483648u | (kin ? 1073741824u : 0u)) | a_14) | (naga_f2u32(((clamp((t_5 / 2.5), 0.0, 1.0) * 1023.0) + 0.5)) << 12u)) | (naga_f2u32(((clamp((push / 1.2), 0.0, 1.0) * 255.0) + 0.5)) << 22u));
}

PointCellOut ConstructPointCellOut(PointRec arg0, uint arg1) {
    PointCellOut ret = (PointCellOut)0;
    ret.rec = arg0;
    ret.flags = arg1;
    return ret;
}

Sway ZeroValueSway() {
    return (Sway)0;
}

Ghost ZeroValueGhost() {
    return (Ghost)0;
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

PointCellOut pointCell(uint ii_2)
{
    PointRec rec = (PointRec)0;
    bool local_86 = (bool)0;
    bool local_87 = (bool)0;
    uint stSlot = NONE;
    Sway st_10 = (Sway)0;
    bool hasSt_7 = false;
    bool local_88 = (bool)0;
    bool local_89 = (bool)0;
    bool local_90 = (bool)0;
    bool local_91 = (bool)0;
    bool local_92 = (bool)0;
    bool local_93 = (bool)0;
    bool local_94 = (bool)0;
    uint shape_4 = (uint)0;
    bool local_95 = (bool)0;
    float extent = (float)0;
    float pace_1 = 0.0;
    uint actMode = 0u;
    float actU = 0.0;
    float actWorldAng = 0.0;
    bool local_96 = (bool)0;
    bool local_97 = (bool)0;
    bool local_98 = (bool)0;
    float qExtent = (float)0;
    float2 dir_1 = (float2)0;
    bool local_99 = (bool)0;
    bool hasNecks = false;
    uint archMode = 0u;
    bool hung = false;
    bool local_100 = (bool)0;
    bool local_101 = (bool)0;
    bool local_102 = (bool)0;
    bool local_103 = (bool)0;
    bool local_104 = (bool)0;
    bool local_105 = (bool)0;
    uint plans = 32767u;
    float3 seeds = (0.0).xxx;
    bool local_106 = (bool)0;
    uint used = 0u;
    uint2 picked = (4294967295u).xx;
    bool local_107 = (bool)0;
    uint c = 0u;
    bool local_108 = (bool)0;
    uint index_3 = (uint)0;
    bool local_109 = (bool)0;
    bool local_110 = (bool)0;
    bool local_111 = (bool)0;
    bool local_112 = (bool)0;
    uint3 buds = (4294967295u).xxx;
    uint budN = 0u;
    bool local_113 = (bool)0;
    bool local_114 = (bool)0;
    bool local_115 = (bool)0;
    uint c_1 = 0u;
    bool local_116 = (bool)0;
    bool local_117 = (bool)0;
    bool local_118 = (bool)0;
    bool local_119 = (bool)0;
    bool local_120 = (bool)0;
    float lost = 0.0;
    uint n_2 = 0u;
    float kinTouch = 0.0;
    uint c_2 = 0u;
    bool local_121 = (bool)0;
    bool local_122 = (bool)0;
    bool local_123 = (bool)0;
    bool local_124 = (bool)0;
    uint otherKind = (uint)0;
    float ratio = (float)0;
    Sway ost = (Sway)0;
    bool hasOst = (bool)0;
    Ghost ogh = (Ghost)0;
    float gr = (float)0;
    bool local_125 = (bool)0;
    bool local_126 = (bool)0;
    float e2_ = (float)0;
    float2 h2_ = (float2)0;
    float pace2_ = (float)0;
    uint role2_ = (uint)0;
    bool local_127 = (bool)0;
    bool local_128 = (bool)0;
    uint archC = (uint)0;
    bool local_129 = (bool)0;
    bool local_130 = (bool)0;
    bool local_131 = (bool)0;
    bool local_132 = (bool)0;
    bool local_133 = (bool)0;
    bool local_134 = (bool)0;
    bool local_135 = (bool)0;
    bool local_136 = (bool)0;
    bool local_137 = (bool)0;
    bool local_138 = (bool)0;
    bool local_139 = (bool)0;
    bool local_140 = (bool)0;
    bool local_141 = (bool)0;
    bool local_142 = (bool)0;
    bool local_143 = (bool)0;
    bool local_144 = (bool)0;
    bool local_145 = (bool)0;

    rec.quad = float4(0.0, 0.0, 0.0, -1.0);
    rec.contacts0_ = uint4(0u, 0u, 0u, 0u);
    rec.contacts1_ = uint4(0u, 0u, 0u, 32767u);
    rec.jelly = float4(1.0, 0.0, 0.0, 0.0);
    rec.squash = (0.0).xxxx;
    rec.morph = (0.0).xxxx;
    rec.tile = (0.0).xxxx;
    rec.fx = (0.0).xxxx;
    Particle p_27 = ConstructParticle(asfloat(parts.Load2(ii_2*40+0)), asfloat(parts.Load2(ii_2*40+8)), asuint(parts.Load(ii_2*40+16)), asfloat(parts.Load(ii_2*40+20)), asfloat(parts.Load(ii_2*40+24)), asuint(parts.Load(ii_2*40+28)), asuint(parts.Load(ii_2*40+32)), asuint(parts.Load(ii_2*40+36)));
    if ((p_27.kind == STONE)) {
        const bool _e46 = stoneGhost(p_27);
        local_86 = !(_e46);
    } else {
        local_86 = false;
    }
    bool _e49 = local_86;
    if (!(_e49)) {
        local_87 = (p_27.kind == FRAMBOID);
    } else {
        local_87 = true;
    }
    bool _e57 = local_87;
    if (_e57) {
        PointRec _e58 = rec;
        const PointCellOut pointcellout = ConstructPointCellOut(_e58, 0u);
        return pointcellout;
    }
    bool alive = (p_27.kind >= FIRST_LIFE);
    if (alive) {
        const uint _e70 = swaySlotOf(p_27.id);
        stSlot = _e70;
        uint _e71 = stSlot;
        if ((_e71 != NONE)) {
            uint _e75 = stSlot;
            Sway _e77 = ConstructSway(asuint(sway.Load(_e75*120+0)), asuint(sway.Load(_e75*120+4)), asuint(sway.Load(_e75*120+8)), asfloat(sway.Load(_e75*120+12)), asuint(sway.Load(_e75*120+16)), asuint(sway.Load(_e75*120+20)), asuint(sway.Load(_e75*120+24)), asfloat(sway.Load(_e75*120+28)), asuint(sway.Load(_e75*120+32)), asfloat(sway.Load(_e75*120+36)), asuint(sway.Load(_e75*120+40)), asuint(sway.Load(_e75*120+44)), asuint(sway.Load(_e75*120+48)), asuint(sway.Load(_e75*120+52)), asfloat(sway.Load2(_e75*120+56)), asuint(sway.Load(_e75*120+64)), asuint(sway.Load(_e75*120+68)), asuint(sway.Load(_e75*120+72)), asuint(sway.Load(_e75*120+76)), asuint(sway.Load(_e75*120+80)), asuint(sway.Load(_e75*120+84)), asuint(sway.Load(_e75*120+88)), asuint(sway.Load(_e75*120+92)), asuint(sway.Load(_e75*120+96)), asuint(sway.Load(_e75*120+100)), asfloat(sway.Load2(_e75*120+104)), asuint(sway.Load(_e75*120+112)));
            st_10 = _e77;
            Sway _e78 = st_10;
            const bool _e80 = swayFresh(_e78, p_27.id);
            hasSt_7 = _e80;
        }
    } else {
        if ((p_27.kind == HUSK)) {
            local_88 = (p_27.age < 2.56);
        } else {
            local_88 = false;
        }
        bool _e90 = local_88;
        if (_e90) {
            local_89 = ((p_27.info & 15u) != 11u);
        } else {
            local_89 = false;
        }
        bool _e99 = local_89;
        if (!(_e99)) {
            if ((p_27.kind == SILT)) {
                local_91 = ((p_27.info & 15u) == 3u);
            } else {
                local_91 = false;
            }
            bool _e114 = local_91;
            if (_e114) {
                local_92 = (p_27.age < 0.4);
            } else {
                local_92 = false;
            }
            bool _e121 = local_92;
            local_90 = _e121;
        } else {
            local_90 = true;
        }
        bool _e123 = local_90;
        if (_e123) {
            const uint _e125 = swaySlotOf(p_27.id);
            stSlot = _e125;
            uint _e126 = stSlot;
            if ((_e126 != NONE)) {
                uint _e130 = stSlot;
                Sway _e132 = ConstructSway(asuint(sway.Load(_e130*120+0)), asuint(sway.Load(_e130*120+4)), asuint(sway.Load(_e130*120+8)), asfloat(sway.Load(_e130*120+12)), asuint(sway.Load(_e130*120+16)), asuint(sway.Load(_e130*120+20)), asuint(sway.Load(_e130*120+24)), asfloat(sway.Load(_e130*120+28)), asuint(sway.Load(_e130*120+32)), asfloat(sway.Load(_e130*120+36)), asuint(sway.Load(_e130*120+40)), asuint(sway.Load(_e130*120+44)), asuint(sway.Load(_e130*120+48)), asuint(sway.Load(_e130*120+52)), asfloat(sway.Load2(_e130*120+56)), asuint(sway.Load(_e130*120+64)), asuint(sway.Load(_e130*120+68)), asuint(sway.Load(_e130*120+72)), asuint(sway.Load(_e130*120+76)), asuint(sway.Load(_e130*120+80)), asuint(sway.Load(_e130*120+84)), asuint(sway.Load(_e130*120+88)), asuint(sway.Load(_e130*120+92)), asuint(sway.Load(_e130*120+96)), asuint(sway.Load(_e130*120+100)), asfloat(sway.Load2(_e130*120+104)), asuint(sway.Load(_e130*120+112)));
                st_10 = _e132;
            }
        }
    }
    Sway _e133 = st_10;
    bool _e134 = hasSt_7;
    const float2 _e135 = drawnPosWith(p_27, _e133, _e134);
    float2 _e138 = view.cam;
    const float2 _e140 = wrapd((_e135 - _e138));
    float _e143 = view.ppu;
    float2 d_3 = (_e140 * _e143);
    float _e147 = view.pointSize;
    if ((_e147 <= 6.0)) {
        float2 _e155 = view.res;
        local_93 = any((abs(d_3) > ((_e155 * 0.5) + (60.0).xx)));
    } else {
        local_93 = false;
    }
    bool _e164 = local_93;
    if (_e164) {
        PointRec _e165 = rec;
        const PointCellOut pointcellout_1 = ConstructPointCellOut(_e165, 0u);
        return pointcellout_1;
    }
    Sway _e168 = st_10;
    bool _e169 = hasSt_7;
    const Sprite _e170 = spriteOfWith(p_27, ii_2, _e168, _e169);
    if ((_e170.px <= 0.0)) {
        PointRec _e174 = rec;
        const PointCellOut pointcellout_2 = ConstructPointCellOut(_e174, 0u);
        return pointcellout_2;
    }
    float _e179 = view.interiorFrom;
    if ((_e179 < 0.0)) {
        local_94 = ((_e170.anim.novel > 0.0) != INTERIOR);
    } else {
        local_94 = false;
    }
    bool _e191 = local_94;
    if (_e191) {
        PointRec _e192 = rec;
        const PointCellOut pointcellout_3 = ConstructPointCellOut(_e192, 0u);
        return pointcellout_3;
    }
    uint k_18 = _e170.kind;
    Ghost gh_1 = _e170.ghost;
    bool ghost_5 = (gh_1.kind != 0u);
    float3 col_2 = _e170.col;
    shape_4 = _e170.shape;
    float swim_2 = _e170.swim;
    float px = _e170.px;
    rec.colPad = float4(col_2, 0.0);
    uint _e210 = shape_4;
    rec.bonds0_.w = _e210;
    rec.bonds1_.w = ii_2;
    rec.geom = float4(px, 1.0, 1.0, 0.0);
    if (!((px <= 2.8))) {
        uint _e225 = view.detail;
        local_95 = (_e225 == 0u);
    } else {
        local_95 = true;
    }
    bool _e229 = local_95;
    if (_e229) {
        float footprint = ((k_18 >= FIRST_LIFE) ? 0.85 : 1.0);
        rec.quad = float4(d_3, (px * footprint), footprint);
        rec.geom.x = min(px, 2.8);
        PointRec _e242 = rec;
        const PointCellOut pointcellout_4 = ConstructPointCellOut(_e242, (alive ? 2u : 0u));
        return pointcellout_4;
    }
    if ((p_27.kind == STONE)) {
        PointRec _e250 = rec;
        const PointCellOut pointcellout_5 = ConstructPointCellOut(_e250, 0u);
        return pointcellout_5;
    }
    const float _e253 = fineLOD(px);
    extent = (1.35 + (SHAPE_ATLAS ? 0.0 : ((_e253 * swim_2) * 0.65)));
    Anim an = _e170.anim;
    if (alive) {
        uint _e274 = st_10.vel;
        bool _e276 = hasSt_7;
        float _e281 = view.ppu;
        float radii = ((length((_e276 ? float2(f16tof32(_e274), f16tof32((_e274) >> 16)) : p_27.vel)) * _e281) / px);
        float _e287 = asfloat(genomes.Load(180+k_18*224));
        float give = (1.0 - (0.72 * min(_e287, 1.0)));
        uint _e301 = st_10.faceW;
        bool _e304 = hasSt_7;
        float rawPace = (_e304 ? float2(f16tof32(_e301), f16tof32((_e301) >> 16)).y : (1.0 - exp((-(radii) * 0.25))));
        pace_1 = ((clamp(rawPace, 0.0, 1.0) * give) * (1.0 - an.sleep));
        bool _e314 = hasSt_7;
        if (_e314) {
            float bScale = (give * (1.0 - an.sleep));
            uint _e322 = st_10.bend;
            rec.jelly.z = (float2(f16tof32(_e322), f16tof32((_e322) >> 16)).x * bScale);
            uint _e329 = st_10.bend2_;
            rec.jelly.w = (float2(f16tof32(_e329), f16tof32((_e329) >> 16)).x * bScale);
            uint _e334 = st_10.squash;
            float2 q_15 = (float2(f16tof32(_e334), f16tof32((_e334) >> 16)) * give);
            const float _e339 = atan2z(q_15.y, q_15.x);
            float axis = (0.5 * _e339);
            uint _e349 = st_10.mealCol;
            rec.squash = float4((float2(cos(axis), sin(axis)) * length(q_15)), asfloat(_e349), 0.0);
            uint _e355 = st_10.pear;
            rec.morph = float4(0.0, 0.0, (float2(f16tof32(_e355), f16tof32((_e355) >> 16)) * bScale));
            uint _e362 = st_10.actInfo;
            uint m_4 = (_e362 & 15u);
            uint _e366 = st_10.actTime;
            float2 aT_2 = float2(f16tof32(_e366), f16tof32((_e366) >> 16));
            if ((m_4 >= 1u)) {
                local_96 = (m_4 <= 4u);
            } else {
                local_96 = false;
            }
            bool _e375 = local_96;
            if (_e375) {
                local_97 = (aT_2.y > 0.01);
            } else {
                local_97 = false;
            }
            bool _e382 = local_97;
            if (_e382) {
                local_98 = (aT_2.x < aT_2.y);
            } else {
                local_98 = false;
            }
            bool _e389 = local_98;
            if (_e389) {
                float2 _e391 = st_10.actTarget;
                const float2 _e393 = wrapd((_e391 - _e135));
                float dist_3 = length(_e393);
                float _e397 = view.ppu;
                float rWorld = max((px / max(_e397, 0.0001)), 0.0001);
                float reachR = (dist_3 / rWorld);
                if ((reachR < 5.0)) {
                    actMode = m_4;
                    actU = clamp((aT_2.x / aT_2.y), 0.0, 1.0);
                    uint _e413 = st_10.actInfo;
                    const float _e425 = atan2z(_e393.y, _e393.x);
                    actWorldAng = ((dist_3 > 0.0001) ? _e425 : ((float(((_e413 >> 4u) & 255u)) / 256.0) * 6.2831855));
                    float _e429 = extent;
                    extent = max(_e429, ((m_4 == 2u) ? 1.77 : 1.59));
                }
            }
        }
        float _e436 = extent;
        float _e437 = pace_1;
        float _e444 = rec.jelly.z;
        float _e448 = rec.jelly.w;
        float4 _e457 = rec.squash;
        float4 _e461 = rec.morph;
        extent = (_e436 * (((1.0 + (0.3 * _e437)) * (1.0 + (0.52 * max(abs(_e444), abs(_e448))))) * exp((length(_e457.xy) + (0.35 * length(_e461.zw))))));
    }
    if (ghost_5) {
        float _e470 = extent;
        float _e473 = view.pointSize;
        extent = max(_e470, ((1.35 * max((_e473 * 0.62), 0.9)) / px));
        if ((gh_1.how == 1u)) {
            float _e485 = extent;
            extent = max(_e485, 1.55);
        }
        if ((gh_1.cause == 8u)) {
            float _e491 = extent;
            extent = max(_e491, 1.75);
        }
        rec.fx.y = ((1.0 + float(gh_1.how)) + min(gh_1.t, 0.999));
    }
    uint _e504 = shape_4;
    if ((_e504 == 14u)) {
        float _e507 = extent;
        const float _e508 = crumbleR(p_27);
        extent = max(_e507, ((2.2 * _e508) / px));
    }
    float2 _e516 = view.res;
    float _e519 = extent;
    if (any((abs(d_3) > ((_e516 * 0.5) + ((px * _e519)).xx)))) {
        PointRec _e525 = rec;
        const PointCellOut pointcellout_6 = ConstructPointCellOut(_e525, 0u);
        return pointcellout_6;
    }
    float _e528 = extent;
    qExtent = _e528;
    const float _e531 = renderHash(p_27.id);
    dir_1 = float2(cos((_e531 * 6.2831855)), sin((_e531 * 6.2831855)));
    if (alive) {
        Sway _e540 = st_10;
        bool _e541 = hasSt_7;
        const float2 _e542 = bodyDirectionWith(ii_2, p_27, _e540, _e541);
        dir_1 = _e542;
    } else {
        if (ghost_5) {
            local_99 = (dot(gh_1.face, gh_1.face) > 1e-6);
        } else {
            local_99 = false;
        }
        bool _e551 = local_99;
        if (_e551) {
            dir_1 = normalize(gh_1.face);
        }
    }
    float _e555 = extent;
    float2 _e556 = dir_1;
    rec.geom = float4(px, _e555, _e556);
    rec.neck = float4(0.12, 0.12, 0.12, an.fed);
    if ((k_18 >= FIRST_LIFE)) {
        const uint _e573 = roleOf(p_27.info);
        const uint _e576 = choosePlanAt(k_18, (ghost_5 ? gh_1.role : _e573));
        shape_4 = _e576;
        uint _e579 = shape_4;
        rec.bonds0_.w = (_e579 | (k_18 << 8u));
        const float2 _e583 = morphOfAt(k_18);
        float4 _e586 = rec.morph;
        rec.morph = float4(_e583, _e586.zw);
        if (alive) {
            uint _e595 = asuint(genomes.Load(0+48+k_18*224));
            if (!((_e595 >= 2147483648u))) {
                Genome _e601 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_18*224+0+0)), asuint(genomes.Load4(k_18*224+0+16)), asuint(genomes.Load4(k_18*224+0+32))), asuint(genomes.Load4(k_18*224+48)), asfloat(genomes.Load(k_18*224+64)), asfloat(genomes.Load(k_18*224+68)), asfloat(genomes.Load(k_18*224+72)), asfloat(genomes.Load(k_18*224+76)), asfloat(genomes.Load(k_18*224+80)), asfloat(genomes.Load(k_18*224+84)), asfloat(genomes.Load(k_18*224+88)), asfloat(genomes.Load(k_18*224+92)), asfloat(genomes.Load(k_18*224+96)), asfloat(genomes.Load(k_18*224+100)), asfloat(genomes.Load(k_18*224+104)), asfloat(genomes.Load(k_18*224+108)), asfloat(genomes.Load(k_18*224+112)), asfloat(genomes.Load(k_18*224+116)), asfloat(genomes.Load(k_18*224+120)), asfloat(genomes.Load(k_18*224+124)), asfloat(genomes.Load(k_18*224+128)), asfloat(genomes.Load(k_18*224+132)), asfloat(genomes.Load(k_18*224+136)), asfloat(genomes.Load(k_18*224+140)), asfloat(genomes.Load(k_18*224+144)), asfloat(genomes.Load(k_18*224+148)), asfloat(genomes.Load(k_18*224+152)), asuint(genomes.Load(k_18*224+156)), asuint(genomes.Load(k_18*224+160)), asuint(genomes.Load(k_18*224+164)), asfloat(genomes.Load(k_18*224+168)), asuint(genomes.Load(k_18*224+172)), asfloat(genomes.Load(k_18*224+176)), asfloat(genomes.Load(k_18*224+180)), asfloat(genomes.Load(k_18*224+184)), asfloat(genomes.Load(k_18*224+188)), asfloat(genomes.Load4(k_18*224+192)), asfloat(genomes.Load4(k_18*224+208)));
                const bool _e603 = tailCell(_e601, p_27.info);
                local_101 = _e603;
            } else {
                local_101 = true;
            }
            bool _e605 = local_101;
            local_100 = _e605;
        } else {
            local_100 = false;
        }
        bool _e607 = local_100;
        if (_e607) {
            uint mom = asuint(intent.Load(8+ii_2*16));
            if ((mom < ((NagaBufferLength(parts) - 0) / 40))) {
                local_102 = (mom != ii_2);
            } else {
                local_102 = false;
            }
            bool _e619 = local_102;
            if (_e619) {
                uint _e625 = asuint(parts.Load(16+mom*40));
                local_103 = (_e625 == k_18);
            } else {
                local_103 = false;
            }
            bool _e628 = local_103;
            hung = _e628;
        }
        float _e631 = pace_1;
        float _e632 = pace_1;
        bool _e636 = hung;
        rec.jelly.y = (_e636 ? (-(_e632) - 1e-6) : _e631);
        uint _e640 = shape_4;
        const float _e641 = bodyArea(_e640, _e583);
        uint _e642 = shape_4;
        const float _e643 = bodyEdge(_e642);
        rec.geom.y = (_e641 + _e643);
        rec.fx.x = ((an.novel > 0.0) ? -(an.novel) : an.sleep);
        if ((an.novel > 0.0)) {
            float _e657 = extent;
            extent = max(_e657, 1.5);
        }
        rec.tile.y = an.ate;
        uint _e665 = view.flags;
        if (((_e665 & 1u) != 0u)) {
            local_104 = (px >= 4.0);
        } else {
            local_104 = false;
        }
        bool _e675 = local_104;
        if (_e675) {
            Genome _e676 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_18*224+0+0)), asuint(genomes.Load4(k_18*224+0+16)), asuint(genomes.Load4(k_18*224+0+32))), asuint(genomes.Load4(k_18*224+48)), asfloat(genomes.Load(k_18*224+64)), asfloat(genomes.Load(k_18*224+68)), asfloat(genomes.Load(k_18*224+72)), asfloat(genomes.Load(k_18*224+76)), asfloat(genomes.Load(k_18*224+80)), asfloat(genomes.Load(k_18*224+84)), asfloat(genomes.Load(k_18*224+88)), asfloat(genomes.Load(k_18*224+92)), asfloat(genomes.Load(k_18*224+96)), asfloat(genomes.Load(k_18*224+100)), asfloat(genomes.Load(k_18*224+104)), asfloat(genomes.Load(k_18*224+108)), asfloat(genomes.Load(k_18*224+112)), asfloat(genomes.Load(k_18*224+116)), asfloat(genomes.Load(k_18*224+120)), asfloat(genomes.Load(k_18*224+124)), asfloat(genomes.Load(k_18*224+128)), asfloat(genomes.Load(k_18*224+132)), asfloat(genomes.Load(k_18*224+136)), asfloat(genomes.Load(k_18*224+140)), asfloat(genomes.Load(k_18*224+144)), asfloat(genomes.Load(k_18*224+148)), asfloat(genomes.Load(k_18*224+152)), asuint(genomes.Load(k_18*224+156)), asuint(genomes.Load(k_18*224+160)), asuint(genomes.Load(k_18*224+164)), asfloat(genomes.Load(k_18*224+168)), asuint(genomes.Load(k_18*224+172)), asfloat(genomes.Load(k_18*224+176)), asfloat(genomes.Load(k_18*224+180)), asfloat(genomes.Load(k_18*224+184)), asfloat(genomes.Load(k_18*224+188)), asfloat(genomes.Load4(k_18*224+192)), asfloat(genomes.Load4(k_18*224+208)));
            const float _e678 = waterTempAt(p_27.pos);
            const Thermal _e683 = thermalState(_e676, _e678, 0.25, 1.25, 0.5, 0.6);
            rec.tile.z = float(_e683.torpid);
            const float _e691 = sunAt(p_27.pos);
            float _e693 = asfloat(genomes.Load(152+k_18*224));
            rec.tile.w = ((_e693 > 0.15) ? _e691 : 0.0);
        }
        if (ghost_5) {
            rec.neck.w = gh_1.fed;
            float _e705 = dir_1.y;
            float _e707 = dir_1.x;
            const float _e708 = atan2z(_e705, _e707);
            rec.fx.w = (gh_1.strikeAt - _e708);
            rec.squash.w = asfloat(((gh_1.cause & 15u) | (gh_1.engulfed ? 16u : 0u)));
        } else {
            uint _e721 = actMode;
            if ((_e721 != 0u)) {
                float _e724 = actWorldAng;
                float _e726 = dir_1.y;
                float _e728 = dir_1.x;
                const float _e729 = atan2z(_e726, _e728);
                float localAng = (_e724 - _e729);
                float _e731 = actU;
                uint uByte = naga_f2u32(clamp((_e731 * 255.0), 0.0, 255.0));
                uint aByte = (naga_f2u32((frac((localAng / 6.2831855)) * 256.0)) & 255u);
                uint _e748 = actMode;
                rec.squash.w = asfloat((((_e748 & 15u) | (uByte << 4u)) | (aByte << 12u)));
            }
        }
        if (!(ghost_5)) {
            local_105 = (an.mark > 0.0);
        } else {
            local_105 = false;
        }
        bool _e765 = local_105;
        if (_e765) {
            rec.fx.z = an.mark;
            float _e773 = dir_1.y;
            float _e775 = dir_1.x;
            const float _e776 = atan2z(_e773, _e775);
            rec.fx.w = (an.markAt - _e776);
        }
        if (alive) {
            float _e787 = view.pointSize;
            const float _e789 = detailLOD(min(px, _e787));
            local_106 = (_e789 > 0.0);
        } else {
            local_106 = false;
        }
        bool _e793 = local_106;
        if (_e793) {
            if (NECKS) {
                local_107 = (px >= 6.0);
            } else {
                local_107 = false;
            }
            bool _e805 = local_107;
            if (_e805) {
                uint4 it_4 = asuint(intent.Load4(ii_2*16));
                uint _e813 = asuint(bondsIn.Load((ii_2 * 5u)*4));
                uint inN = min(_e813, 4u);
                const uint _e816 = bondKind(p_27, p_27);
                uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
                bool loop_init_9 = true;
                while(true) {
                    if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
                    loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
                    if (!loop_init_9) {
                        uint _e974 = c;
                        c = (_e974 + 1u);
                    }
                    loop_init_9 = false;
                    uint _e819 = c;
                    if ((_e819 < 6u)) {
                        uint _e824 = used;
                        local_108 = (_e824 < 3u);
                    } else {
                        local_108 = false;
                    }
                    bool _e828 = local_108;
                    if (_e828) {
                    } else {
                        break;
                    }
                    {
                        index_3 = NONE;
                        uint _e831 = c;
                        if ((_e831 < 2u)) {
                            uint _e836 = c;
                            index_3 = ((_e836 == 1u) ? it_4.w : it_4.z);
                        } else {
                            uint _e840 = c;
                            if (((_e840 - 2u) < inN)) {
                                uint _e847 = c;
                                uint _e852 = asuint(bondsIn.Load((((ii_2 * 5u) + _e847) - 1u)*4));
                                index_3 = _e852;
                            }
                        }
                        uint _e853 = index_3;
                        if (!((_e853 == NONE))) {
                            uint _e859 = index_3;
                            local_109 = (_e859 == ii_2);
                        } else {
                            local_109 = true;
                        }
                        bool _e862 = local_109;
                        if (!(_e862)) {
                            uint _e866 = index_3;
                            uint _e868 = picked.x;
                            local_110 = (_e866 == _e868);
                        } else {
                            local_110 = true;
                        }
                        bool _e871 = local_110;
                        if (!(_e871)) {
                            uint _e875 = index_3;
                            uint _e877 = picked.y;
                            local_111 = (_e875 == _e877);
                        } else {
                            local_111 = true;
                        }
                        bool _e880 = local_111;
                        if (_e880) {
                            continue;
                        }
                        uint _e882 = index_3;
                        Particle partner = ConstructParticle(asfloat(parts.Load2(_e882*40+0)), asfloat(parts.Load2(_e882*40+8)), asuint(parts.Load(_e882*40+16)), asfloat(parts.Load(_e882*40+20)), asfloat(parts.Load(_e882*40+24)), asuint(parts.Load(_e882*40+28)), asuint(parts.Load(_e882*40+32)), asuint(parts.Load(_e882*40+36)));
                        if (!((partner.kind != k_18))) {
                            const bool _e890 = neckKind(_e816, k_18, partner);
                            local_112 = !(_e890);
                        } else {
                            local_112 = true;
                        }
                        bool _e893 = local_112;
                        if (_e893) {
                            continue;
                        }
                        const Sway _e895 = swayAt(partner.id);
                        const bool _e897 = swayFresh(_e895, partner.id);
                        float _e899 = asfloat(genomes.Load(124+k_18*224));
                        float _e901 = asfloat(genomes.Load(88+k_18*224));
                        uint _e902 = index_3;
                        const float _e903 = cellRadiusWith(partner, _e899, _e901, _e902, _e895, _e897);
                        float ratio_1 = (_e903 / px);
                        const float2 _e905 = drawnPosWith(partner, _e895, _e897);
                        const float2 _e907 = wrapd((_e905 - _e135));
                        float _e910 = view.ppu;
                        float2 offset = ((_e907 * _e910) / (px).xx);
                        float reach_2 = ((1.65 * (1.0 + ratio_1)) + (0.12 * min(1.0, ratio_1)));
                        if ((dot(offset, offset) > (reach_2 * reach_2))) {
                            continue;
                        }
                        uint _e926 = index_3;
                        const float2 _e927 = bodyDirectionWith(_e926, partner, _e895, _e897);
                        uint _e928 = plans;
                        uint _e931 = used;
                        const uint _e937 = roleOf(partner.info);
                        const uint _e938 = choosePlanAt(k_18, _e937);
                        uint _e940 = used;
                        plans = ((_e928 & ~((31u << (5u * _e931)))) | (_e938 << (5u * _e940)));
                        uint _e945 = used;
                        rec.bonds0_[min(uint(_e945), 3u)] = (f32tof16(offset[0]) | f32tof16(offset[1]) << 16);
                        uint _e949 = used;
                        const float _e953 = atan2z(_e927.y, _e927.x);
                        float2 _e954 = float2(ratio_1, _e953);
                        rec.bonds1_[min(uint(_e949), 3u)] = (f32tof16(_e954[0]) | f32tof16(_e954[1]) << 16);
                        uint _e956 = used;
                        const float _e959 = renderHash(partner.id);
                        seeds[min(uint(_e956), 2u)] = _e959;
                        uint _e960 = used;
                        if ((_e960 == 0u)) {
                            uint _e964 = index_3;
                            picked.x = _e964;
                        } else {
                            uint _e965 = used;
                            if ((_e965 == 1u)) {
                                uint _e969 = index_3;
                                picked.y = _e969;
                            }
                        }
                        uint _e971 = used;
                        used = (_e971 + 1u);
                    }
                }
            }
            uint _e982 = stSlot;
            uint _e985 = stSlot;
            if ((_e985 != NONE)) {
                float _e991 = st_10.time;
                float _e994 = view.time;
                local_113 = (_e991 == _e994);
            } else {
                local_113 = false;
            }
            bool _e997 = local_113;
            uint row = (_e997 ? (_e982 * 6u) : NONE);
            if (NECKS) {
                local_114 = (px >= 6.0);
            } else {
                local_114 = false;
            }
            bool _e1005 = local_114;
            if (_e1005) {
                local_115 = (row != NONE);
            } else {
                local_115 = false;
            }
            bool _e1011 = local_115;
            if (_e1011) {
                uint2 loop_bound_10 = uint2(4294967295u, 4294967295u);
                bool loop_init_10 = true;
                while(true) {
                    if (all(loop_bound_10 == uint2(0u, 0u))) { break; }
                    loop_bound_10 -= uint2(loop_bound_10.y == 0u, 1u);
                    if (!loop_init_10) {
                        uint _e1184 = c_1;
                        c_1 = (_e1184 + 1u);
                    }
                    loop_init_10 = false;
                    uint _e1014 = c_1;
                    if ((_e1014 < 6u)) {
                        uint _e1019 = used;
                        local_116 = (_e1019 < 3u);
                    } else {
                        local_116 = false;
                    }
                    bool _e1023 = local_116;
                    if (_e1023) {
                    } else {
                        break;
                    }
                    {
                        uint _e1025 = c_1;
                        uint tRaw = asuint(touch.Load((row + _e1025)*4));
                        if ((tRaw == NONE)) {
                            break;
                        }
                        uint index_4 = (tRaw & TOUCH_IDX);
                        if (!((index_4 >= ((NagaBufferLength(parts) - 0) / 40)))) {
                            uint _e1040 = picked.x;
                            local_117 = (index_4 == _e1040);
                        } else {
                            local_117 = true;
                        }
                        bool _e1043 = local_117;
                        if (!(_e1043)) {
                            uint _e1048 = picked.y;
                            local_118 = (index_4 == _e1048);
                        } else {
                            local_118 = true;
                        }
                        bool _e1051 = local_118;
                        if (_e1051) {
                            continue;
                        }
                        Particle q_16 = ConstructParticle(asfloat(parts.Load2(index_4*40+0)), asfloat(parts.Load2(index_4*40+8)), asuint(parts.Load(index_4*40+16)), asfloat(parts.Load(index_4*40+20)), asfloat(parts.Load(index_4*40+24)), asuint(parts.Load(index_4*40+28)), asuint(parts.Load(index_4*40+32)), asuint(parts.Load(index_4*40+36)));
                        if ((q_16.kind < FIRST_LIFE)) {
                            continue;
                        }
                        uint _e1062 = asuint(genomes.Load(164+k_18*224));
                        uint _e1064 = asuint(genomes.Load(164+q_16.kind*224));
                        if (!((_e1062 == _e1064))) {
                            uint _e1070 = asuint(genomes.Load(160+k_18*224));
                            uint _e1072 = asuint(genomes.Load(164+q_16.kind*224));
                            local_119 = (_e1070 == _e1072);
                        } else {
                            local_119 = true;
                        }
                        bool _e1075 = local_119;
                        if (!(_e1075)) {
                            uint _e1080 = asuint(genomes.Load(160+q_16.kind*224));
                            uint _e1082 = asuint(genomes.Load(164+k_18*224));
                            local_120 = (_e1080 == _e1082);
                        } else {
                            local_120 = true;
                        }
                        bool _e1085 = local_120;
                        if (!(_e1085)) {
                            continue;
                        }
                        const Sway _e1088 = swayAt(q_16.id);
                        const bool _e1090 = swayFresh(_e1088, q_16.id);
                        float _e1092 = asfloat(genomes.Load(88+q_16.kind*224));
                        const Anim _e1093 = animOfWith(q_16, _e1092, _e1088, _e1090);
                        if ((an.born == _e1093.born)) {
                            continue;
                        }
                        uint childId = (an.born ? p_27.id : q_16.id);
                        const float _e1105 = birthDur(childId);
                        float t_11 = ((an.born ? p_27.age : q_16.age) / _e1105);
                        float neck = (0.55 * (1.0 - smoothstep(0.2, 0.95, t_11)));
                        if ((neck > 0.01)) {
                            float _e1117 = asfloat(genomes.Load(124+q_16.kind*224));
                            float _e1119 = asfloat(genomes.Load(88+q_16.kind*224));
                            const float _e1120 = cellRadiusWith(q_16, _e1117, _e1119, index_4, _e1088, _e1090);
                            float ratio_2 = (_e1120 / px);
                            const float2 _e1122 = drawnPosWith(q_16, _e1088, _e1090);
                            const float2 _e1124 = wrapd((_e1122 - _e135));
                            float _e1127 = view.ppu;
                            float2 offset_1 = ((_e1124 * _e1127) / (px).xx);
                            const float2 _e1131 = bodyDirectionWith(index_4, q_16, _e1088, _e1090);
                            uint _e1132 = plans;
                            uint _e1135 = used;
                            const uint _e1142 = roleOf(q_16.info);
                            const uint _e1143 = choosePlanAt(q_16.kind, _e1142);
                            uint _e1145 = used;
                            plans = ((_e1132 & ~((31u << (5u * _e1135)))) | (_e1143 << (5u * _e1145)));
                            uint _e1150 = used;
                            rec.bonds0_[min(uint(_e1150), 3u)] = (f32tof16(offset_1[0]) | f32tof16(offset_1[1]) << 16);
                            uint _e1154 = used;
                            const float _e1158 = atan2z(_e1131.y, _e1131.x);
                            float2 _e1159 = float2(ratio_2, _e1158);
                            rec.bonds1_[min(uint(_e1154), 3u)] = (f32tof16(_e1159[0]) | f32tof16(_e1159[1]) << 16);
                            uint _e1161 = used;
                            const float _e1164 = renderHash(q_16.id);
                            seeds[min(uint(_e1161), 2u)] = _e1164;
                            uint _e1166 = used;
                            rec.neck[min(uint(_e1166), 3u)] = (0.12 + neck);
                            float _e1170 = extent;
                            extent = max(_e1170, (1.2 + neck));
                            uint _e1175 = used;
                            used = (_e1175 + 1u);
                            uint _e1177 = budN;
                            buds[min(uint(_e1177), 2u)] = index_4;
                            uint _e1180 = budN;
                            budN = (_e1180 + 1u);
                        }
                        if (an.born) {
                            break;
                        }
                    }
                }
            }
            float _e1193 = asfloat(genomes.Load(144+k_18*224));
            float _e1194 = pace_1;
            const float _e1197 = bodyAspect(_e583, _e1193, max(_e1194, 0.0));
            if ((row != NONE)) {
                uint2 loop_bound_11 = uint2(4294967295u, 4294967295u);
                bool loop_init_11 = true;
                while(true) {
                    if (all(loop_bound_11 == uint2(0u, 0u))) { break; }
                    loop_bound_11 -= uint2(loop_bound_11.y == 0u, 1u);
                    if (!loop_init_11) {
                        uint _e1554 = c_2;
                        c_2 = (_e1554 + 1u);
                    }
                    loop_init_11 = false;
                    uint _e1202 = c_2;
                    if ((_e1202 < 6u)) {
                    } else {
                        break;
                    }
                    {
                        uint _e1206 = c_2;
                        uint tRaw_1 = asuint(touch.Load((row + _e1206)*4));
                        if ((tRaw_1 == NONE)) {
                            break;
                        }
                        uint index_5 = (tRaw_1 & TOUCH_IDX);
                        float gain = smoothstep(0.0, 1.0, (float((tRaw_1 >> 28u)) / 15.0));
                        if ((index_5 >= ((NagaBufferLength(parts) - 0) / 40))) {
                            continue;
                        }
                        Particle other = ConstructParticle(asfloat(parts.Load2(index_5*40+0)), asfloat(parts.Load2(index_5*40+8)), asuint(parts.Load(index_5*40+16)), asfloat(parts.Load(index_5*40+20)), asfloat(parts.Load(index_5*40+24)), asuint(parts.Load(index_5*40+28)), asuint(parts.Load(index_5*40+32)), asuint(parts.Load(index_5*40+36)));
                        if ((other.kind == STONE)) {
                            const bool _e1233 = stoneGhost(other);
                            local_121 = _e1233;
                        } else {
                            local_121 = false;
                        }
                        bool _e1235 = local_121;
                        if (_e1235) {
                            const Ghost _e1238 = ghostOf(other);
                            local_122 = (_e1238.kind != 0u);
                        } else {
                            local_122 = false;
                        }
                        bool calcG = local_122;
                        if (!((other.kind == STONE))) {
                            local_123 = (other.kind == FRAMBOID);
                        } else {
                            local_123 = true;
                        }
                        bool _e1254 = local_123;
                        if (_e1254) {
                            local_124 = !(calcG);
                        } else {
                            local_124 = false;
                        }
                        bool isStone = local_124;
                        uint3 _e1260 = buds;
                        if (any((_e1260 == (index_5).xxx))) {
                            continue;
                        }
                        otherKind = other.kind;
                        ratio = 0.0;
                        ost = ZeroValueSway();
                        hasOst = false;
                        ogh = ZeroValueGhost();
                        if (isStone) {
                            const float _e1278 = grainRadius(other.id, (other.kind == FRAMBOID));
                            float _e1283 = view.ppu;
                            ratio = (((_e1278 * 0.88) * _e1283) / px);
                        } else {
                            if ((other.kind >= FIRST_LIFE)) {
                                const Sway _e1290 = swayAt(other.id);
                                ost = _e1290;
                                Sway _e1291 = ost;
                                const bool _e1293 = swayFresh(_e1291, other.id);
                                hasOst = _e1293;
                                float _e1298 = asfloat(genomes.Load(124+other.kind*224));
                                float _e1300 = asfloat(genomes.Load(88+other.kind*224));
                                Sway _e1301 = ost;
                                bool _e1302 = hasOst;
                                const float _e1303 = cellRadiusWith(other, _e1298, _e1300, index_5, _e1301, _e1302);
                                ratio = (_e1303 / px);
                            } else {
                                const Ghost _e1305 = ghostOf(other);
                                ogh = _e1305;
                                uint _e1307 = ogh.kind;
                                if ((_e1307 == 0u)) {
                                    continue;
                                }
                                uint _e1311 = ogh.how;
                                float _e1313 = ogh.t;
                                const float _e1314 = ghostFade(_e1311, _e1313);
                                float keep = (1.0 - _e1314);
                                if ((keep <= 0.02)) {
                                    continue;
                                }
                                uint _e1320 = ogh.kind;
                                otherKind = _e1320;
                                uint _e1323 = ogh.kind;
                                float _e1326 = asfloat(genomes.Load(124+_e1323*224));
                                uint _e1328 = ogh.role;
                                float gs = (_e1326 * (1.0 - (0.12 * float(_e1328))));
                                float _e1336 = ogh.pack;
                                const float _e1337 = packRoom(_e1336, gs);
                                gr = (gs * _e1337);
                                uint _e1341 = ogh.how;
                                if ((_e1341 == 3u)) {
                                    float _e1344 = gr;
                                    const float _e1347 = grainRadius(other.id, false);
                                    float _e1353 = ogh.t;
                                    const float2 _e1354 = calcStage(_e1353);
                                    gr = lerp(_e1344, ((_e1347 * 0.88) / 0.085), smoothstep(0.0, 1.0, _e1354.x));
                                }
                                float _e1362 = view.pointSize;
                                float _e1363 = gr;
                                ratio = (((_e1362 * _e1363) * keep) / px);
                                const Sway _e1368 = swayAt(other.id);
                                ost = _e1368;
                            }
                        }
                        Sway _e1369 = ost;
                        bool _e1370 = hasOst;
                        const float2 _e1371 = drawnPosWith(other, _e1369, _e1370);
                        float2 oPos = (isStone ? other.pos : _e1371);
                        const float2 _e1375 = wrapd((oPos - _e135));
                        float _e1378 = view.ppu;
                        float2 offset_2 = ((_e1375 * _e1378) / (px).xx);
                        float dist_4 = length(offset_2);
                        float _e1383 = ratio;
                        if (!((dist_4 > (2.6 * (1.0 + _e1383))))) {
                            local_125 = (dist_4 < 0.001);
                        } else {
                            local_125 = true;
                        }
                        bool _e1395 = local_125;
                        if (_e1395) {
                            continue;
                        }
                        if (!(isStone)) {
                            uint _e1399 = otherKind;
                            local_126 = (_e1399 == k_18);
                        } else {
                            local_126 = false;
                        }
                        bool kin_1 = local_126;
                        float _e1403 = ratio;
                        if ((dist_4 <= (1.25 * (1.0 + _e1403)))) {
                            float _e1409 = kinTouch;
                            float _e1410 = ratio;
                            kinTouch = (_e1409 + ((kin_1 ? (1.0 - smoothstep(0.85, 1.2, (dist_4 / (1.0 + _e1410)))) : 0.0) * gain));
                        }
                        float2 u_8 = (offset_2 / (dist_4).xx);
                        uint _e1425 = shape_4;
                        float2 _e1426 = dir_1;
                        float _e1428 = asfloat(genomes.Load(180+k_18*224));
                        const float _e1429 = outlineReach(k_18, _e1425, _e583, _e1197, _e1426, u_8, _e1428);
                        float _e1430 = ratio;
                        e2_ = (0.8 * _e1430);
                        if (!(isStone)) {
                            h2_ = float2(1.0, 0.0);
                            pace2_ = 0.0;
                            const uint _e1442 = roleOf(other.info);
                            role2_ = _e1442;
                            uint _e1445 = otherKind;
                            if ((other.kind >= FIRST_LIFE)) {
                                Sway _e1450 = ost;
                                bool _e1451 = hasOst;
                                const float2 _e1452 = bodyDirectionWith(index_5, other, _e1450, _e1451);
                                h2_ = _e1452;
                                uint _e1454 = ost.faceW;
                                bool _e1457 = hasOst;
                                float _e1461 = asfloat(genomes.Load(180+_e1445*224));
                                pace2_ = ((_e1457 ? float2(f16tof32(_e1454), f16tof32((_e1454) >> 16)).y : 0.0) * (1.0 - (0.72 * min(_e1461, 1.0))));
                            } else {
                                float2 _e1470 = ogh.face;
                                const float2 _e1471 = dirz(_e1470);
                                h2_ = _e1471;
                                uint _e1473 = ogh.role;
                                role2_ = _e1473;
                            }
                            uint _e1474 = otherKind;
                            const float2 _e1475 = morphOfAt(_e1474);
                            uint _e1476 = otherKind;
                            uint _e1477 = otherKind;
                            uint _e1478 = role2_;
                            const uint _e1479 = choosePlanAt(_e1477, _e1478);
                            float _e1481 = asfloat(genomes.Load(144+_e1445*224));
                            float _e1482 = pace2_;
                            const float _e1485 = bodyAspect(_e1475, _e1481, max(_e1482, 0.0));
                            float2 _e1486 = h2_;
                            float _e1489 = asfloat(genomes.Load(180+_e1445*224));
                            const float _e1490 = outlineReach(_e1476, _e1479, _e1475, _e1485, _e1486, -(u_8), _e1489);
                            float _e1491 = ratio;
                            e2_ = (_e1490 * _e1491);
                        }
                        float _e1493 = e2_;
                        if ((dist_4 >= (1.05 * (_e1429 + _e1493)))) {
                            continue;
                        }
                        float _e1505 = e2_;
                        float _e1506 = e2_;
                        float tFull = max(((kin_1 ? 0.44 : 0.5) * _e1429), (((((dist_4 * dist_4) + (_e1429 * _e1429)) - (_e1505 * _e1506)) / (2.0 * dist_4)) - 0.012));
                        float t_12 = lerp(max(tFull, (_e1429 + 0.4)), tFull, gain);
                        const uint _e1522 = contactWord(u_8, t_12, max((_e1429 - t_12), 0.0), kin_1);
                        uint _e1523 = n_2;
                        if ((_e1523 < 3u)) {
                            uint _e1527 = n_2;
                            rec.contacts0_[min(uint(_e1527), 3u)] = _e1522;
                        } else {
                            uint _e1530 = n_2;
                            rec.contacts1_[min(uint((_e1530 - 3u)), 3u)] = _e1522;
                        }
                        uint _e1535 = n_2;
                        n_2 = (_e1535 + 1u);
                        float x_4 = min((t_12 / max(_e1429, 0.15)), 1.0);
                        float _e1542 = lost;
                        lost = (_e1542 + ((acos(x_4) - (x_4 * sqrt((1.0 - (x_4 * x_4))))) * 0.31830987));
                    }
                }
            }
            float _e1557 = asfloat(genomes.Load(176+k_18*224));
            if ((_e1557 > 0.15)) {
                float _e1560 = kinTouch;
                uint _e1564 = st_10.ease;
                bool _e1567 = hasSt_7;
                float tightK = (_e1567 ? float2(f16tof32(_e1564), f16tof32((_e1564) >> 16)).x : min(1.0, _e1560));
                float _e1572 = asfloat(genomes.Load(176+k_18*224));
                float _e1575 = view.tightFrom;
                float _e1579 = view.tightSpan;
                rec.tile.x = (clamp(((_e1572 - _e1575) / _e1579), 0.0, 1.0) * tightK);
            }
            uint _e1585 = used;
            if ((_e1585 > 0u)) {
                float _e1592 = rec.tile.x;
                if (!((_e1592 < 0.65))) {
                    float _e1600 = rec.neck.x;
                    float _e1603 = rec.neck.y;
                    float _e1606 = rec.neck.z;
                    local_128 = (max(_e1600, max(_e1603, _e1606)) > 0.12);
                } else {
                    local_128 = true;
                }
                bool _e1612 = local_128;
                local_127 = _e1612;
            } else {
                local_127 = false;
            }
            bool _e1614 = local_127;
            hasNecks = _e1614;
            float _e1617 = lost;
            rec.jelly.x = (1.0 / sqrt((1.0 - (0.7 * min(_e1617, 0.45)))));
            float _e1627 = extent;
            float _e1630 = rec.jelly.x;
            extent = (_e1627 * _e1630);
            float _e1632 = extent;
            qExtent = _e1632;
        }
        float3 _e1635 = seeds;
        float2 _e1636 = _e1635.xy;
        rec.contacts0_.w = (uint(round(clamp(_e1636[0], 0.0, 1.0) * 65535.0)) | uint(round(clamp(_e1636[1], 0.0, 1.0) * 65535.0)) << 16);
        uint _e1640 = plans;
        float _e1644 = seeds.z;
        rec.contacts1_.w = ((_e1640 & 65535u) | (naga_f2u32(((_e1644 * 65535.0) + 0.5)) << 16u));
        if (ghost_5) {
            rec.colPad = float4(_e170.live, 0.0);
        }
        if ((px >= 7.5)) {
            float _e1660 = asfloat(genomes.Load(152+k_18*224));
            float photoC = clamp(_e1660, 0.0, 1.0);
            uint _e1665 = asuint(genomes.Load(164+k_18*224));
            const uint _e1668 = pcgHash((_e1665 ^ 739982445u));
            archC = naga_mod(_e1668, 7u);
            if ((photoC > 0.45)) {
                uint pPick = naga_mod(_e1668, 5u);
                archC = ((pPick == 4u) ? 6u : ((pPick == 3u) ? 3u : ((pPick == 2u) ? 2u : ((pPick == 1u) ? 1u : 0u))));
            } else {
                float _e1694 = asfloat(genomes.Load(104+k_18*224));
                if ((_e1694 > 0.35)) {
                    uint hPick = naga_mod(_e1668, 5u);
                    archC = ((hPick == 4u) ? 5u : ((hPick == 3u) ? 4u : ((hPick == 2u) ? 3u : ((hPick == 1u) ? 1u : 0u))));
                }
            }
            uint _e1718 = archC;
            if (!((_e1718 == 2u))) {
                uint _e1724 = archC;
                local_129 = (_e1724 == 3u);
            } else {
                local_129 = true;
            }
            bool _e1728 = local_129;
            if (!(_e1728)) {
                uint _e1732 = archC;
                local_130 = (_e1732 == 5u);
            } else {
                local_130 = true;
            }
            bool _e1736 = local_130;
            uint _e1739 = archC;
            if (!((_e1739 == 4u))) {
                uint _e1745 = archC;
                local_131 = (_e1745 == 6u);
            } else {
                local_131 = true;
            }
            bool _e1749 = local_131;
            archMode = (_e1749 ? 2u : (_e1736 ? 1u : 0u));
        }
    }
    if (alive) {
        local_132 = (px >= 7.5);
    } else {
        local_132 = false;
    }
    bool _e1756 = local_132;
    if (_e1756) {
        local_133 = (an.ate > 0.0);
    } else {
        local_133 = false;
    }
    bool _e1763 = local_133;
    if (_e1763) {
        const float _e1768 = cellTempo(p_27.id);
        local_134 = (an.ate < (1.6 * _e1768));
    } else {
        local_134 = false;
    }
    bool hasMeal = local_134;
    if (alive) {
        local_135 = (px >= 7.5);
    } else {
        local_135 = false;
    }
    bool _e1779 = local_135;
    if (_e1779) {
        local_136 = (p_27.age < 0.1);
    } else {
        local_136 = false;
    }
    bool isNewborn = local_136;
    if (!(ghost_5)) {
        local_137 = (an.mark > 0.0);
    } else {
        local_137 = false;
    }
    bool hasBite = local_137;
    if (hasBite) {
        local_138 = (px >= 7.5);
    } else {
        local_138 = false;
    }
    bool biteFx = local_138;
    if (!(ghost_5)) {
        uint _e1804 = actMode;
        local_139 = (_e1804 != 0u);
    } else {
        local_139 = true;
    }
    bool _e1808 = local_139;
    if (!(_e1808)) {
        if (hasBite) {
            local_141 = (px < 7.5);
        } else {
            local_141 = false;
        }
        bool _e1817 = local_141;
        local_140 = _e1817;
    } else {
        local_140 = true;
    }
    bool _e1819 = local_140;
    if (!(_e1819)) {
        local_142 = (an.novel > 0.0);
    } else {
        local_142 = true;
    }
    bool _e1827 = local_142;
    if (!(_e1827)) {
        local_143 = hasMeal;
    } else {
        local_143 = true;
    }
    bool _e1832 = local_143;
    if (!(_e1832)) {
        local_144 = isNewborn;
    } else {
        local_144 = true;
    }
    bool _e1837 = local_144;
    if (!(_e1837)) {
        bool _e1841 = hasNecks;
        local_145 = _e1841;
    } else {
        local_145 = true;
    }
    bool specialFx = local_145;
    uint _e1855 = archMode;
    uint flags = ((((specialFx ? 1u : 0u) | (alive ? 2u : 0u)) | (biteFx ? 4u : 0u)) | (_e1855 << 3u));
    float _e1860 = qExtent;
    float _e1862 = qExtent;
    rec.quad = float4(d_3, (px * _e1860), _e1862);
    PointRec _e1864 = rec;
    const PointCellOut pointcellout_7 = ConstructPointCellOut(_e1864, flags);
    return pointcellout_7;
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

[numthreads(64, 1, 1)]
void pointPrep(uint3 gid : SV_DispatchThreadID)
{
    uint listId = 0u;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;

    uint idx = gid.x;
    uint count; quadW.InterlockedOr(52u*4, 0, count);
    if ((idx >= count)) {
        return;
    }
    uint n_5 = ((NagaBufferLength(parts) - 0) / 40);
    uint recCap = ((NagaBufferLengthRW(pointRecW) - 0) / 208);
    uint recSlot = (NECKS ? idx : ((recCap - 1u) - idx));
    uint ii_3; quadW.InterlockedOr(((QUAD_HEAD + n_5) + recSlot)*4, 0, ii_3);
    const PointCellOut _e26 = pointCell(ii_3);
    if ((_e26.rec.quad.w <= 0.0)) {
        return;
    }
    {
        PointRec _value2 = _e26.rec;
        pointRecW.Store4(recSlot*208+0, asuint(_value2.quad));
        pointRecW.Store4(recSlot*208+16, asuint(_value2.colPad));
        pointRecW.Store4(recSlot*208+32, asuint(_value2.geom));
        pointRecW.Store4(recSlot*208+48, asuint(_value2.morph));
        pointRecW.Store4(recSlot*208+64, asuint(_value2.squash));
        pointRecW.Store4(recSlot*208+80, asuint(_value2.jelly));
        pointRecW.Store4(recSlot*208+96, asuint(_value2.tile));
        pointRecW.Store4(recSlot*208+112, asuint(_value2.neck));
        pointRecW.Store4(recSlot*208+128, asuint(_value2.fx));
        pointRecW.Store4(recSlot*208+144, asuint(_value2.bonds0_));
        pointRecW.Store4(recSlot*208+160, asuint(_value2.bonds1_));
        pointRecW.Store4(recSlot*208+176, asuint(_value2.contacts0_));
        pointRecW.Store4(recSlot*208+192, asuint(_value2.contacts1_));
    }
    bool specialFx_1 = ((_e26.flags & 1u) != 0u);
    bool alive_1 = ((_e26.flags & 2u) != 0u);
    bool biteFx_1 = ((_e26.flags & 4u) != 0u);
    uint archMode_1 = ((_e26.flags >> 3u) & 3u);
    float px_1 = _e26.rec.geom.x;
    if (specialFx_1) {
        listId = 0u;
    } else {
        if (biteFx_1) {
            listId = (8u + archMode_1);
        } else {
            if (!(!(alive_1))) {
                local = (px_1 < 7.5);
            } else {
                local = true;
            }
            bool _e70 = local;
            if (!(_e70)) {
                float _e76 = view.interiorFrom;
                if ((_e76 >= 100000000.0)) {
                    local_2 = (px_1 < 30.0);
                } else {
                    local_2 = false;
                }
                bool _e84 = local_2;
                local_1 = _e84;
            } else {
                local_1 = true;
            }
            bool _e86 = local_1;
            if (_e86) {
                listId = 1u;
            } else {
                if ((px_1 <= ((archMode_1 == 0u) ? 30.0 : 22.0))) {
                    listId = (2u + archMode_1);
                } else {
                    listId = (5u + archMode_1);
                }
            }
        }
    }
    uint _e98 = listId;
    if ((_e98 > 1u)) {
        uint _e105 = view.flags;
        local_3 = ((_e105 & 2u) != 0u);
    } else {
        local_3 = false;
    }
    bool _e111 = local_3;
    if (_e111) {
        listId = 0u;
    }
    uint _e115 = listId;
    uint _e121; quadW.InterlockedAdd((5u + (_e115 * 4u))*4, 1u, _e121);
    uint _e126 = listId;
    { uint dummy = 0; quadW.InterlockedExchange(((((QUAD_HEAD + n_5) + recCap) + (_e126 * recCap)) + _e121)*4, recSlot, dummy); }
    return;
}
