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

struct Grow {
    bool tree;
    float angle;
    uint every;
    float curl;
    uint pattern;
    uint depth;
    int _pad6_0;
    int _pad6_1;
    float3 beat;
    int _end_pad_0;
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

struct BO {
    float4 pos : SV_Position;
    float3 col : LOC0;
    float side : LOC1;
    float cover : LOC2;
    float2 across : LOC3;
    float2 along : LOC4;
    nointerpolation uint kind : LOC5;
    float4 aux : LOC6;
    nointerpolation float3 flow : LOC7;
};

struct BondEnds {
    Particle p;
    Particle q;
    uint index;
    uint n;
    float rp;
    float rq;
    float2 dq;
};

struct BondSeg {
    float t;
    float side;
    float len;
    float rest;
    float lod;
    float ends;
    float strength;
    float fade;
    float3 colP;
    int _pad9_0;
    float3 colQ;
    int _pad10_0;
    float2 normal;
    float2 tangent;
};

struct BondLook {
    float halfWidth;
    int _pad1_0;
    int _pad1_1;
    int _pad1_2;
    float3 col;
    float cover;
    float2 shift;
    int _pad4_0;
    int _pad4_1;
    float4 aux;
};

static const uint MAXK = 1024u;
static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint HUSK = 2u;
static const uint CYST = 14u;
static const uint NONE = 4294967295u;
static const uint LOOK_BORN = 4096u;
static const uint LOOK_NOVEL = 2097152u;
static const uint BOND_WALL = 0u;
static const uint BOND_BRIDGE = 1u;
static const uint BOND_THREAD = 2u;
static const uint BOND_PAD = 3u;
static const uint BOND_HYPHA = 4u;
static const uint BOND_STALK = 5u;
static const uint BOND_NET = 6u;
static const uint BOND_JELLY = 7u;
static const float2 TURN_BEND = float2(-0.5, -0.1);
static const float2 CUP_FROM = float2(10.0, 22.0);

cbuffer view : register(b0) { View view; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
ByteAddressBuffer intent : register(t3);
ByteAddressBuffer livingList : register(t4);
ByteAddressBuffer focus : register(t5);
ByteAddressBuffer sway : register(t9);
ByteAddressBuffer heatField : register(t11);
ByteAddressBuffer segs : register(t12);
static float bondPair = (float)0;
static float4 treeWay = (float4)0;
static float4 treeBond = (float4)0;

struct VertexOutput_vsBridge {
    float3 col_1 : LOC0;
    float side : LOC1;
    float cover : LOC2;
    float2 across : LOC3;
    float2 along : LOC4;
    nointerpolation uint kind_2 : LOC5;
    float4 aux : LOC6;
    nointerpolation float3 flow : LOC7;
    float4 pos_1 : SV_Position;
};

float atan2z(float y, float x)
{
    bool local_2 = (bool)0;

    if ((x == 0.0)) {
        local_2 = (y == 0.0);
    } else {
        local_2 = false;
    }
    bool _e10 = local_2;
    return (_e10 ? 0.0 : atan2(y, x));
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
    bool local_3 = (bool)0;

    if ((g.photo > 0.55)) {
        local_3 = (g.tail.w >= 0.5);
    } else {
        local_3 = false;
    }
    bool _e11 = local_3;
    return _e11;
}

uint pcgHash(uint v_1)
{
    uint s_20 = ((v_1 * 747796405u) + 2891336453u);
    uint w = (((s_20 >> ((s_20 >> 28u) + 4u)) ^ s_20) * 277803737u);
    return ((w >> 22u) ^ w);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
}

uint genOf(uint info_1)
{
    return ((info_1 >> 16u) & 255u);
}

float willOf(uint info_2)
{
    return (float(((info_2 >> 24u) & 15u)) * 0.06666667);
}

uint turnOf(uint info_3)
{
    return ((info_3 >> 28u) & 3u);
}

uint orderOf(uint info_4)
{
    return (info_4 >> 30u);
}

Grow ConstructGrow(bool arg0, float arg1, uint arg2, float arg3, uint arg4, uint arg5, float3 arg6) {
    Grow ret = (Grow)0;
    ret.tree = arg0;
    ret.angle = arg1;
    ret.every = arg2;
    ret.curl = arg3;
    ret.pattern = arg4;
    ret.depth = arg5;
    ret.beat = arg6;
    return ret;
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

Grow growOf(Genome g_1)
{
    uint _e2 = g_1.dev.w;
    float4 w_1 = (float4(_e2 & 0xFF, _e2 >> 8 & 0xFF, _e2 >> 16 & 0xFF, _e2 >> 24) / 255.0);
    uint every = (g_1.dev.z >> 29u);
    float curl = ((w_1.y * 2.0) - 1.0);
    const Grow grow = ConstructGrow((g_1.dev.x >= 2147483648u), lerp(0.25, 2.1, (float((g_1.dev.y >> 24u)) / 255.0)), ((every == 1u) ? 2u : every), (((curl * curl) * curl) * 0.7), min(naga_f2u32((w_1.z * 5.0)), 4u), min(naga_f2u32((w_1.w * 4.0)), 3u), float3(g_1.beat.x, (g_1.beat.y * 6.2831855), g_1.beat.z));
    return grow;
}

bool tailCell(Genome g_2, uint info_5)
{
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;

    if ((g_2.dev.x < 2147483648u)) {
        local_4 = (g_2.adhesion > 0.15);
    } else {
        local_4 = false;
    }
    bool _e12 = local_4;
    if (_e12) {
        local_5 = (g_2.tail.x > 0.0);
    } else {
        local_5 = false;
    }
    bool _e20 = local_5;
    if (_e20) {
        const uint _e23 = orderOf(info_5);
        local_6 = (_e23 == 2u);
    } else {
        local_6 = false;
    }
    bool _e27 = local_6;
    return _e27;
}

Grow growAt(Genome g_3, uint info_6)
{
    Grow gr = (Grow)0;

    const Grow _e2 = growOf(g_3);
    gr = _e2;
    const bool _e4 = tailCell(g_3, info_6);
    if (_e4) {
        gr.tree = true;
        gr.every = 0u;
        gr.curl = 0.0;
        gr.pattern = 0u;
        gr.depth = 0u;
    }
    Grow _e15 = gr;
    const Grow grow_1 = _e15;
    return grow_1;
}

float thermoOf(Genome g_4)
{
    return (float((g_4.dev.w & 255u)) / 255.0);
}

Thermal ConstructThermal(float arg0, float arg1, float arg2, bool arg3) {
    Thermal ret = (Thermal)0;
    ret.perf = arg0;
    ret.stress = arg1;
    ret.x = arg2;
    ret.torpid = arg3;
    return ret;
}

Thermal thermalState(Genome g_5, float t, float specBonus, float torporAt, float flat, float warm)
{
    float x_1 = ((t - g_5.topt) / max(g_5.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_5.tol - 2.0) / 13.0), 0.0, 1.0))));
    float y_1 = ((x_1 > 0.0) ? (max((x_1 - flat), 0.0) / warm) : min((x_1 + flat), 0.0));
    bool torpid = (x_1 < -(torporAt));
    const Thermal thermal = ConstructThermal((torpid ? 0.0 : (peak * exp((-(y_1) * y_1)))), smoothstep(0.3, 0.9, abs(x_1)), x_1, torpid);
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
    float t_1 = (clamp((age / dur), 0.0, 1.0) - 1.0);
    return ((1.0 + (((2.0 * t_1) * t_1) * t_1)) + (t_1 * t_1));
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
    bool local_7 = (bool)0;
    float gap = 0.0;

    float dist = length(dLive);
    float reach_3 = ((4.2 * (myR + partR)) + 0.15);
    if (!((dist < 0.0001))) {
        local_7 = (dist > reach_3);
    } else {
        local_7 = true;
    }
    bool _e18 = local_7;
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
    return ((dLive / (dist).xx) * ((_e62 * _e63) * (1.0 - smoothstep((0.75 * reach_3), reach_3, dist))));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint swaySlot2_(uint id_3, uint n)
{
    uint a_6 = naga_mod(id_3, n);
    uint b_3 = naga_mod((((id_3 ^ (id_3 >> 16u)) * 73244475u) ^ 2654435769u), n);
    return ((b_3 == a_6) ? naga_mod((a_6 + 1u), n) : b_3);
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

Sway swayAt(uint id_4)
{
    uint n_1 = ((NagaBufferLength(sway) - 0) / 120);
    Sway st_8 = ConstructSway(asuint(sway.Load(naga_mod(id_4, n_1)*120+0)), asuint(sway.Load(naga_mod(id_4, n_1)*120+4)), asuint(sway.Load(naga_mod(id_4, n_1)*120+8)), asfloat(sway.Load(naga_mod(id_4, n_1)*120+12)), asuint(sway.Load(naga_mod(id_4, n_1)*120+16)), asuint(sway.Load(naga_mod(id_4, n_1)*120+20)), asuint(sway.Load(naga_mod(id_4, n_1)*120+24)), asfloat(sway.Load(naga_mod(id_4, n_1)*120+28)), asuint(sway.Load(naga_mod(id_4, n_1)*120+32)), asfloat(sway.Load(naga_mod(id_4, n_1)*120+36)), asuint(sway.Load(naga_mod(id_4, n_1)*120+40)), asuint(sway.Load(naga_mod(id_4, n_1)*120+44)), asuint(sway.Load(naga_mod(id_4, n_1)*120+48)), asuint(sway.Load(naga_mod(id_4, n_1)*120+52)), asfloat(sway.Load2(naga_mod(id_4, n_1)*120+56)), asuint(sway.Load(naga_mod(id_4, n_1)*120+64)), asuint(sway.Load(naga_mod(id_4, n_1)*120+68)), asuint(sway.Load(naga_mod(id_4, n_1)*120+72)), asuint(sway.Load(naga_mod(id_4, n_1)*120+76)), asuint(sway.Load(naga_mod(id_4, n_1)*120+80)), asuint(sway.Load(naga_mod(id_4, n_1)*120+84)), asuint(sway.Load(naga_mod(id_4, n_1)*120+88)), asuint(sway.Load(naga_mod(id_4, n_1)*120+92)), asuint(sway.Load(naga_mod(id_4, n_1)*120+96)), asuint(sway.Load(naga_mod(id_4, n_1)*120+100)), asfloat(sway.Load2(naga_mod(id_4, n_1)*120+104)), asuint(sway.Load(naga_mod(id_4, n_1)*120+112)));
    if ((st_8.id == id_4)) {
        const Sway sway_1 = st_8;
        return sway_1;
    }
    const uint _e10 = swaySlot2_(id_4, n_1);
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
    int2 g_9 = naga_f2i32(_e4);
    float2 u_2 = (p - (0.5).xx);
    int2 i = naga_f2i32(floor(u_2));
    float2 t_2 = (u_2 - floor(u_2));
    int x0_ = naga_mod(asint(asuint(naga_mod(i.x, g_9.x)) + asuint(g_9.x)), g_9.x);
    int x1_ = naga_mod(asint(asuint(x0_) + asuint(int(1))), g_9.x);
    int y0_ = naga_mod(asint(asuint(naga_mod(i.y, g_9.y)) + asuint(g_9.y)), g_9.y);
    int y1_ = naga_mod(asint(asuint(y0_) + asuint(int(1))), g_9.y);
    uint row0_ = (base + uint(asint(asuint(y0_) * asuint(g_9.x))));
    uint row1_ = (base + uint(asint(asuint(y1_) * asuint(g_9.x))));
    float _e47 = asfloat(heatField.Load((row0_ + uint(x0_))*4));
    float _e52 = asfloat(heatField.Load((row0_ + uint(x1_))*4));
    float _e59 = asfloat(heatField.Load((row1_ + uint(x0_))*4));
    float _e64 = asfloat(heatField.Load((row1_ + uint(x1_))*4));
    return lerp(lerp(_e47, _e52, t_2.x), lerp(_e59, _e64, t_2.x), t_2.y);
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
    bool local_8 = (bool)0;

    uint _e4 = view.focusOn;
    if ((_e4 == 0u)) {
        return true;
    }
    uint k_7 = p_2.kind;
    const bool _e9 = kindOn(k_7);
    if (!(_e9)) {
        return false;
    }
    if ((k_7 < FIRST_LIFE)) {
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
    Genome g_10 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_7*224+0+0)), asuint(genomes.Load4(k_7*224+0+16)), asuint(genomes.Load4(k_7*224+0+32))), asuint(genomes.Load4(k_7*224+48)), asfloat(genomes.Load(k_7*224+64)), asfloat(genomes.Load(k_7*224+68)), asfloat(genomes.Load(k_7*224+72)), asfloat(genomes.Load(k_7*224+76)), asfloat(genomes.Load(k_7*224+80)), asfloat(genomes.Load(k_7*224+84)), asfloat(genomes.Load(k_7*224+88)), asfloat(genomes.Load(k_7*224+92)), asfloat(genomes.Load(k_7*224+96)), asfloat(genomes.Load(k_7*224+100)), asfloat(genomes.Load(k_7*224+104)), asfloat(genomes.Load(k_7*224+108)), asfloat(genomes.Load(k_7*224+112)), asfloat(genomes.Load(k_7*224+116)), asfloat(genomes.Load(k_7*224+120)), asfloat(genomes.Load(k_7*224+124)), asfloat(genomes.Load(k_7*224+128)), asfloat(genomes.Load(k_7*224+132)), asfloat(genomes.Load(k_7*224+136)), asfloat(genomes.Load(k_7*224+140)), asfloat(genomes.Load(k_7*224+144)), asfloat(genomes.Load(k_7*224+148)), asfloat(genomes.Load(k_7*224+152)), asuint(genomes.Load(k_7*224+156)), asuint(genomes.Load(k_7*224+160)), asuint(genomes.Load(k_7*224+164)), asfloat(genomes.Load(k_7*224+168)), asuint(genomes.Load(k_7*224+172)), asfloat(genomes.Load(k_7*224+176)), asfloat(genomes.Load(k_7*224+180)), asfloat(genomes.Load(k_7*224+184)), asfloat(genomes.Load(k_7*224+188)), asfloat(genomes.Load4(k_7*224+192)), asfloat(genomes.Load4(k_7*224+208)));
    float e_8 = (p_2.energy / g_10.reproE);
    uint _e40 = view.stateMode;
    if ((_e40 == 1u)) {
        return (e_8 < 0.35);
    }
    uint _e47 = view.stateMode;
    if ((_e47 == 2u)) {
        return (e_8 > 0.85);
    }
    uint _e54 = view.stateMode;
    if ((_e54 >= 4u)) {
        uint4 it_1 = asuint(intent.Load4(index*16));
        const float _e61 = waterTempAt(p_2.pos);
        const float _e62 = thermoOf(g_10);
        if ((it_1.w != NONE)) {
            local_8 = (it_1.w != it_1.z);
        } else {
            local_8 = false;
        }
        bool _e78 = local_8;
        float warmth = (_e61 + ((4.0 * _e62) * (1.0 + (0.5 * (float((it_1.z != NONE)) + float(_e78))))));
        const Thermal _e91 = thermalState(g_10, warmth, 0.25, 1.25, 0.5, 0.6);
        uint _e98 = view.stateMode;
        return ((_e98 == 5u) ? _e91.torpid : (_e91.x > 0.3));
    }
    return (p_2.age > (0.8 * g_10.lifespan));
}

bool isMember(uint id_5)
{
    uint lo_1 = 0u;
    uint hi_1 = (uint)0;
    uint it = 0u;

    uint _e5 = view.memberN;
    hi_1 = _e5;
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init) {
            uint _e31 = it;
            it = (_e31 + 1u);
        }
        loop_init = false;
        uint _e9 = it;
        if ((_e9 < 20u)) {
        } else {
            break;
        }
        {
            uint _e12 = lo_1;
            uint _e13 = hi_1;
            if ((_e12 >= _e13)) {
                break;
            }
            uint _e15 = lo_1;
            uint _e16 = hi_1;
            uint mid_1 = naga_div((_e15 + _e16), 2u);
            uint v_3 = asuint(focus.Load((32u + mid_1)*4));
            if ((v_3 == id_5)) {
                return true;
            }
            if ((v_3 < id_5)) {
                lo_1 = (mid_1 + 1u);
            } else {
                hi_1 = mid_1;
            }
        }
    }
    return false;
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

uint choosePlan(Genome g_6, uint role)
{
    bool local_9 = (bool)0;

    uint gene = naga_mod((naga_f2u32(g_6.shape) + (role * 5u)), 12u);
    const float _e14 = renderHash((g_6.serial ^ g_6.sig[0].x));
    if ((_e14 > 0.28)) {
        return gene;
    }
    if ((g_6.calcify > 0.55)) {
        return ((naga_mod(gene, 2u) == 0u) ? 4u : 7u);
    }
    if ((g_6.adhesion > 0.7)) {
        return ((naga_mod(gene, 2u) == 0u) ? 3u : 10u);
    }
    if ((g_6.advect < 0.18)) {
        local_9 = (g_6.swim < 0.25);
    } else {
        local_9 = false;
    }
    bool _e46 = local_9;
    if (_e46) {
        return 9u;
    }
    if ((g_6.photo > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 11u : 3u);
    }
    if ((g_6.dFlesh > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 2u : 1u);
    }
    if ((g_6.swim > 0.6)) {
        return ((naga_mod(gene, 2u) == 0u) ? 6u : 5u);
    }
    return gene;
}

float smin(float a_1, float b, float k_1)
{
    float h = (max((k_1 - abs((a_1 - b))), 0.0) / max(k_1, 1e-5));
    return (min(a_1, b) - (((h * h) * k_1) * 0.25));
}

float smax(float a_2, float b_1, float k_2)
{
    const float _e5 = smin(-(a_2), -(b_1), k_2);
    return -(_e5);
}

float sdSeg(float2 p_3, float2 a_3, float2 b_2)
{
    float2 pa = (p_3 - a_3);
    float2 ba = (b_2 - a_3);
    float h_1 = clamp((dot(pa, ba) / max(dot(ba, ba), 1e-6)), 0.0, 1.0);
    return length((pa - (ba * h_1)));
}

float facetSD(float2 q, float radius_2, float sides_1, float rounding, float calcify)
{
    float c_2 = smoothstep(0.35, 0.92, calcify);
    if ((c_2 < 0.01)) {
        return (length(q) - radius_2);
    }
    const float _e14 = atan2z(q.y, q.x);
    float meanR = lerp((0.5 + (0.5 * cos((6.2831855 / (2.0 * sides_1))))), 1.0, rounding);
    const float _e34 = polygonRadius((_e14 + (0.14 * sin(((_e14 * 3.0) + 1.7)))), sides_1, rounding);
    float r_2 = lerp(1.0, (_e34 / max(meanR, 0.6)), c_2);
    return (length(q) - (radius_2 * r_2));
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
    float r_3 = length(q_2);
    float arms = (filose ? (5.0 + floor((s_1.x * 3.0))) : (3.0 + floor((s_1.x * 2.0))));
    float bend = ((0.28 * sin(((r_3 * 3.8) + (s_1.y * 5.0)))) + (0.14 * sin(((_e6 * 2.0) + s_1.y))));
    float c_3 = max(0.0, cos(((_e6 * arms) + bend)));
    float lobe = (filose ? pow(c_3, 3.2) : pow(c_3, 1.9));
    float core = (filose ? 0.36 : 0.39);
    float reach_4 = ((filose ? 0.5 : 0.47) + (0.055 * sin(((_e6 * 3.0) + (s_1.x * 6.2831855)))));
    float armSD = ((r_3 - (core + (reach_4 * lobe))) * (filose ? 0.68 : 0.76));
    const float _e75 = facetSD(q_2, (core + 0.06), 9.0, 0.55, calcify_2);
    const float _e79 = smin(_e75, armSD, (filose ? 0.12 : 0.16));
    return _e79;
}

float desmidSD(float2 q_3, float2 s_2, float calcify_3)
{
    float side_1 = ((q_3.x > 0.0) ? 1.0 : -1.0);
    float2 v_4 = (q_3 - float2((side_1 * 0.4), (0.025 * side_1)));
    const float _e17 = atan2z(v_4.y, v_4.x);
    float nScallop = (4.0 + floor((s_2.x * 3.0)));
    float edge_1 = (0.41 + (0.055 * cos(((_e17 * nScallop) + ((side_1 * s_2.y) * 1.5)))));
    const float _e41 = facetSD((v_4 * float2(1.08, 0.9)), edge_1, 8.0, 0.45, calcify_3);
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
    float2 v_5 = float2(q_5.x, (q_5.y + curve));
    float u_3 = clamp((v_5.x / 0.9), -1.0, 1.0);
    float r_4 = (((0.37 * pow(max(0.0, (1.0 - (u_3 * u_3))), 0.58)) * (1.0 + (0.12 * u_3))) + 0.03);
    const float _e57 = sdSeg(v_5, float2(-0.86, 0.0), float2(0.86, 0.0));
    float d_4 = (_e57 - r_4);
    return (d_4 * 0.85);
}

float slipperSD(float2 q_6, float2 s_5, float calcify_6)
{
    float2 v_6 = float2(q_6.x, ((q_6.y + (0.11 * q_6.x)) + (0.055 * sin(((q_6.x * 4.5) + s_5.y)))));
    const float _e30 = facetSD((v_6 * float2(0.82, 1.36)), (0.72 - (0.065 * q_6.x)), 10.0, 0.6, calcify_6);
    float mouth = (length(((v_6 - float2(0.08, 0.44)) * float2(0.95, 1.55))) - 0.24);
    const float _e44 = smax(_e30, -(mouth), 0.11);
    return _e44;
}

float spiralSD(float2 q_7, float2 s_6, float calcify_7)
{
    float sd = 10.0;
    uint j = 0u;

    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e40 = j;
            j = (_e40 + 1u);
        }
        loop_init_1 = false;
        uint _e7 = j;
        if ((_e7 < 6u)) {
        } else {
            break;
        }
        {
            uint _e10 = j;
            float t_3 = (float(_e10) / 5.0);
            float a_7 = ((t_3 * 5.2) + (s_6.y * 0.7));
            float2 c_4 = (float2(cos(a_7), sin(a_7)) * (0.11 + (t_3 * 0.36)));
            const float _e35 = facetSD((q_7 - c_4), (0.2 + (t_3 * 0.23)), 8.0, 0.5, calcify_7);
            float _e36 = sd;
            const float _e38 = smin(_e36, _e35, 0.075);
            sd = _e38;
        }
    }
    float _e42 = sd;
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
    float2 v_7 = (q_9 - float2(0.22, 0.02));
    float u_4 = clamp(((v_7.x + 0.42) / 0.8), 0.0, 1.0);
    float cupW = ((0.14 + (0.34 * smoothstep(0.0, 0.82, u_4))) + (0.06 * smoothstep(0.75, 1.0, u_4)));
    const float _e34 = sdSeg(v_7, float2(-0.36, 0.0), float2(0.32, 0.0));
    float cup_1 = (_e34 - cupW);
    float disc = (length(((v_7 - float2(0.56, 0.0)) * float2(1.2, 0.95))) - 0.26);
    const float _e49 = smax(cup_1, -(disc), 0.1);
    float2 sv = float2(q_9.x, (q_9.y - (0.11 * sin(((q_9.x * 6.5) + (s_8.y * 6.2831855))))));
    const float _e70 = sdSeg(sv, float2(-0.92, 0.0), float2(-0.14, 0.0));
    float stalk = (_e70 - 0.052);
    const float _e74 = smin(_e49, stalk, 0.13);
    return _e74;
}

float chainSD(float2 q_10, float2 s_9, float calcify_10)
{
    float sd_1 = 10.0;
    uint j_1 = 0u;
    bool local_10 = (bool)0;

    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e66 = j_1;
            j_1 = (_e66 + 1u);
        }
        loop_init_2 = false;
        uint _e7 = j_1;
        if ((_e7 < 4u)) {
        } else {
            break;
        }
        {
            uint _e10 = j_1;
            float x_2 = ((float(_e10) - 1.5) * 0.41);
            float2 v_8 = (q_10 - float2(x_2, (0.13 * sin(((x_2 * 4.8) + (s_9.y * 5.0))))));
            uint _e27 = j_1;
            if (!((_e27 == 1u))) {
                uint _e33 = j_1;
                local_10 = (_e33 == 2u);
            } else {
                local_10 = true;
            }
            bool _e37 = local_10;
            uint _e43 = j_1;
            float r_5 = ((0.27 + (0.04 * float(_e37))) + (0.025 * sin(((float(_e43) * 2.1) + (s_9.x * 5.0)))));
            const float _e61 = facetSD((v_8 * float2(0.95, 1.06)), r_5, 7.0, 0.55, calcify_10);
            float _e62 = sd_1;
            const float _e64 = smin(_e62, _e61, 0.085);
            sd_1 = _e64;
        }
    }
    float _e68 = sd_1;
    return _e68;
}

float latticeSD(float2 q_11, float2 s_10, float calcify_11)
{
    float2 v_9 = float2(q_11.x, (q_11.y + (0.09 * sin(((q_11.x * 3.6) + (s_10.y * 3.0))))));
    float c_5 = smoothstep(0.3, 0.85, calcify_11);
    float p_19 = lerp(1.42, 1.1, c_5);
    float ax = pow(((abs(v_9.x) * 1.02) + 0.0001), p_19);
    float ay = pow(((abs(v_9.y) * 1.78) + 0.0001), p_19);
    float lens = ((pow((ax + ay), (1.0 / p_19)) - lerp(0.92, 1.02, c_5)) * 0.65);
    return lens;
}

float2 morphOf(Genome g_7)
{
    const float _e6 = renderHash((g_7.serial ^ g_7.sig[0].y));
    const float _e14 = renderHash(((g_7.serial ^ g_7.sig[1].x) ^ 917u));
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

float bodyAspect(float2 s_12, float swim, float pace)
{
    return (((0.82 + (s_12.x * 0.38)) + (min(swim, 1.5) * 0.1)) * (1.0 + (0.3 * pace)));
}

Sway swayOf(Particle p_4)
{
    bool local_11 = (bool)0;
    Sway none = (Sway)0;

    const Sway _e2 = swayAt(p_4.id);
    if (!((_e2.id != p_4.id))) {
        float _e11 = view.time;
        local_11 = ((abs((frac((((_e11 - _e2.time) / 4096.0) + 0.5)) - 0.5)) * 4096.0) > 0.2);
    } else {
        local_11 = true;
    }
    bool _e27 = local_11;
    if (_e27) {
        none.id = ~(p_4.id);
        Sway _e32 = none;
        const Sway sway_3 = _e32;
        return sway_3;
    }
    const Sway sway_4 = _e2;
    return sway_4;
}

float2 cellDirectionWith(Particle p_5, Sway st, bool hasSt)
{
    uint _e4 = st.face;
    float2 v_10 = (hasSt ? float2(f16tof32(_e4), f16tof32((_e4) >> 16)) : p_5.vel);
    const float _e8 = renderHash(p_5.id);
    const float _e13 = atan2z(v_10.y, v_10.x);
    float a_8 = ((dot(v_10, v_10) > 1e-6) ? _e13 : (_e8 * 6.2831855));
    return float2(cos(a_8), sin(a_8));
}

float2 bodyDirectionWith(uint ii_3, Particle p_6, Sway st_1, bool hasSt_1)
{
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;

    uint m_2 = asuint(intent.Load(8+ii_3*16));
    uint _e13 = asuint(genomes.Load(0+48+p_6.kind*224));
    if (!((_e13 >= 2147483648u))) {
        Genome _e19 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_6.kind*224+0+0)), asuint(genomes.Load4(p_6.kind*224+0+16)), asuint(genomes.Load4(p_6.kind*224+0+32))), asuint(genomes.Load4(p_6.kind*224+48)), asfloat(genomes.Load(p_6.kind*224+64)), asfloat(genomes.Load(p_6.kind*224+68)), asfloat(genomes.Load(p_6.kind*224+72)), asfloat(genomes.Load(p_6.kind*224+76)), asfloat(genomes.Load(p_6.kind*224+80)), asfloat(genomes.Load(p_6.kind*224+84)), asfloat(genomes.Load(p_6.kind*224+88)), asfloat(genomes.Load(p_6.kind*224+92)), asfloat(genomes.Load(p_6.kind*224+96)), asfloat(genomes.Load(p_6.kind*224+100)), asfloat(genomes.Load(p_6.kind*224+104)), asfloat(genomes.Load(p_6.kind*224+108)), asfloat(genomes.Load(p_6.kind*224+112)), asfloat(genomes.Load(p_6.kind*224+116)), asfloat(genomes.Load(p_6.kind*224+120)), asfloat(genomes.Load(p_6.kind*224+124)), asfloat(genomes.Load(p_6.kind*224+128)), asfloat(genomes.Load(p_6.kind*224+132)), asfloat(genomes.Load(p_6.kind*224+136)), asfloat(genomes.Load(p_6.kind*224+140)), asfloat(genomes.Load(p_6.kind*224+144)), asfloat(genomes.Load(p_6.kind*224+148)), asfloat(genomes.Load(p_6.kind*224+152)), asuint(genomes.Load(p_6.kind*224+156)), asuint(genomes.Load(p_6.kind*224+160)), asuint(genomes.Load(p_6.kind*224+164)), asfloat(genomes.Load(p_6.kind*224+168)), asuint(genomes.Load(p_6.kind*224+172)), asfloat(genomes.Load(p_6.kind*224+176)), asfloat(genomes.Load(p_6.kind*224+180)), asfloat(genomes.Load(p_6.kind*224+184)), asfloat(genomes.Load(p_6.kind*224+188)), asfloat(genomes.Load4(p_6.kind*224+192)), asfloat(genomes.Load4(p_6.kind*224+208)));
        const bool _e21 = tailCell(_e19, p_6.info);
        local_12 = _e21;
    } else {
        local_12 = true;
    }
    bool _e23 = local_12;
    if (_e23) {
        float _e27 = asfloat(genomes.Load(176+p_6.kind*224));
        local_13 = (_e27 > 0.15);
    } else {
        local_13 = false;
    }
    bool _e31 = local_13;
    if (_e31) {
        local_14 = (m_2 < ((NagaBufferLength(parts) - 0) / 40));
    } else {
        local_14 = false;
    }
    bool _e38 = local_14;
    if (_e38) {
        local_15 = (m_2 != ii_3);
    } else {
        local_15 = false;
    }
    bool _e43 = local_15;
    if (_e43) {
        uint _e49 = asuint(parts.Load(16+m_2*40));
        local_16 = (_e49 == p_6.kind);
    } else {
        local_16 = false;
    }
    bool _e53 = local_16;
    if (_e53) {
        float2 _e58 = asfloat(parts.Load2(0+m_2*40));
        const float2 _e60 = wrapd((p_6.pos - _e58));
        if ((dot(_e60, _e60) > 1e-10)) {
            return normalize(_e60);
        }
    }
    const float2 _e65 = cellDirectionWith(p_6, st_1, hasSt_1);
    return _e65;
}

float2 bodyDirection(uint ii_4, Particle p_7)
{
    const Sway _e2 = swayOf(p_7);
    const float2 _e6 = bodyDirectionWith(ii_4, p_7, _e2, (_e2.id == p_7.id));
    return _e6;
}

float packRoom(float pack, float size)
{
    bool local_17 = (bool)0;

    float _e4 = view.pointSize;
    const float _e6 = detailLOD((_e4 * size));
    if (!((_e6 <= 0.0))) {
        local_17 = !((pack > 0.01));
    } else {
        local_17 = true;
    }
    bool _e16 = local_17;
    if (_e16) {
        return 1.0;
    }
    float _e20 = view.linkR;
    float room = ((0.75 * _e20) * sqrt((0.6046 / pack)));
    return lerp(1.0, min(1.0, (room / (0.085 * size))), _e6);
}

float packFitWith(Particle p_8, uint index_1, float size_1, Sway st_2, bool hasSt_2)
{
    float _e7 = view.pointSize;
    const float _e9 = detailLOD((_e7 * size_1));
    if ((_e9 <= 0.0)) {
        return 1.0;
    }
    if (hasSt_2) {
        const float _e14 = packRoom(st_2.pack, size_1);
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

Anim animOfWith(Particle p_9, float reproE, Sway st_3, bool hasSt_3)
{
    Anim a_4 = (Anim)0;
    bool local_18 = (bool)0;

    a_4 = ConstructAnim(1.0, float(((p_9.info & 15u) == CYST)), (p_9.energy / max(reproE, 0.01)), 0.0, 0.0, 0.0, 99.0, 0.0, false, false);
    if (!(hasSt_3)) {
        Anim _e25 = a_4;
        const Anim anim = _e25;
        return anim;
    }
    a_4.seen = true;
    const float _e29 = birthDur(p_9.id);
    if (((st_3.look & LOOK_BORN) != 0u)) {
        local_18 = (p_9.age < _e29);
    } else {
        local_18 = false;
    }
    bool _e41 = local_18;
    a_4.born = _e41;
    bool _e43 = a_4.born;
    if (_e43) {
        const float _e46 = budGrowth(p_9.age, _e29);
        a_4.grow = _e46;
    }
    uint _e47 = st_3.sleep;
    float2 sl = float2(f16tof32(_e47), f16tof32((_e47) >> 16));
    a_4.sleep = sl.x;
    uint _e52 = st_3.fed;
    a_4.fed = float2(f16tof32(_e52), f16tof32((_e52) >> 16)).x;
    uint _e55 = st_3.ev;
    float2 ev = float2(f16tof32(_e55), f16tof32((_e55) >> 16));
    a_4.mark = sl.y;
    a_4.markAt = ((float(((st_3.look >> 13u) & 255u)) / 256.0) * 6.2831855);
    const float _e71 = cellTempo(p_9.id);
    float gulpT = (0.4 * _e71);
    a_4.gulp = ((ev.y < gulpT) ? sin(((3.1415927 * ev.y) / gulpT)) : 0.0);
    a_4.ate = ev.y;
    if (((st_3.look & LOOK_NOVEL) != 0u)) {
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

float2 actLungeOffset(Particle p_10, Sway st_4)
{
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;
    bool local_22 = (bool)0;
    bool local_23 = (bool)0;

    uint mode_2 = (st_4.actInfo & 15u);
    if ((mode_2 == 0u)) {
        return (0.0).xx;
    }
    uint _e9 = st_4.actTime;
    float2 aT = float2(f16tof32(_e9), f16tof32((_e9) >> 16));
    if ((p_10.kind >= FIRST_LIFE)) {
        if (!((mode_2 > 4u))) {
            local_19 = (aT.y <= 0.01);
        } else {
            local_19 = true;
        }
        bool _e23 = local_19;
        if (!(_e23)) {
            local_20 = (aT.x >= aT.y);
        } else {
            local_20 = true;
        }
        bool _e31 = local_20;
        if (_e31) {
            return (0.0).xx;
        }
        Genome g_11 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_10.kind*224+0+0)), asuint(genomes.Load4(p_10.kind*224+0+16)), asuint(genomes.Load4(p_10.kind*224+0+32))), asuint(genomes.Load4(p_10.kind*224+48)), asfloat(genomes.Load(p_10.kind*224+64)), asfloat(genomes.Load(p_10.kind*224+68)), asfloat(genomes.Load(p_10.kind*224+72)), asfloat(genomes.Load(p_10.kind*224+76)), asfloat(genomes.Load(p_10.kind*224+80)), asfloat(genomes.Load(p_10.kind*224+84)), asfloat(genomes.Load(p_10.kind*224+88)), asfloat(genomes.Load(p_10.kind*224+92)), asfloat(genomes.Load(p_10.kind*224+96)), asfloat(genomes.Load(p_10.kind*224+100)), asfloat(genomes.Load(p_10.kind*224+104)), asfloat(genomes.Load(p_10.kind*224+108)), asfloat(genomes.Load(p_10.kind*224+112)), asfloat(genomes.Load(p_10.kind*224+116)), asfloat(genomes.Load(p_10.kind*224+120)), asfloat(genomes.Load(p_10.kind*224+124)), asfloat(genomes.Load(p_10.kind*224+128)), asfloat(genomes.Load(p_10.kind*224+132)), asfloat(genomes.Load(p_10.kind*224+136)), asfloat(genomes.Load(p_10.kind*224+140)), asfloat(genomes.Load(p_10.kind*224+144)), asfloat(genomes.Load(p_10.kind*224+148)), asfloat(genomes.Load(p_10.kind*224+152)), asuint(genomes.Load(p_10.kind*224+156)), asuint(genomes.Load(p_10.kind*224+160)), asuint(genomes.Load(p_10.kind*224+164)), asfloat(genomes.Load(p_10.kind*224+168)), asuint(genomes.Load(p_10.kind*224+172)), asfloat(genomes.Load(p_10.kind*224+176)), asfloat(genomes.Load(p_10.kind*224+180)), asfloat(genomes.Load(p_10.kind*224+184)), asfloat(genomes.Load(p_10.kind*224+188)), asfloat(genomes.Load4(p_10.kind*224+192)), asfloat(genomes.Load4(p_10.kind*224+208)));
        const uint _e42 = roleOf(p_10.info);
        float myR_1 = ((0.085 * g_11.size) * (1.0 - (0.12 * float(_e42))));
        float partR_1 = ((float(((st_4.actInfo >> 12u) & 255u)) / 255.0) * 0.4);
        const float2 _e68 = wrapd((st_4.actTarget - p_10.pos));
        const float2 _e69 = actLungeStep(mode_2, clamp((aT.x / aT.y), 0.0, 1.0), _e68, myR_1, partR_1);
        return _e69;
    }
    if ((p_10.kind == HUSK)) {
        if (!((mode_2 == 5u))) {
            local_22 = (mode_2 == 7u);
        } else {
            local_22 = true;
        }
        bool _e83 = local_22;
        local_21 = _e83;
    } else {
        local_21 = false;
    }
    bool _e85 = local_21;
    if (_e85) {
        const float _e92 = cellTempo(p_10.id);
        float dur_1 = (((mode_2 == 5u) ? 0.9 : 1.152) * _e92);
        float u_5 = clamp((p_10.age / dur_1), 0.0, 1.0);
        const float2 _e102 = wrapd((st_4.actTarget - p_10.pos));
        float dist_1 = length(_e102);
        if (!((dist_1 < 0.0001))) {
            local_23 = (dist_1 > 0.75);
        } else {
            local_23 = true;
        }
        bool _e112 = local_23;
        if (_e112) {
            return (0.0).xx;
        }
        float reachK = (1.0 - smoothstep(0.6, 0.75, dist_1));
        if ((mode_2 == 5u)) {
            float s_21 = smoothstep(0.05, 0.68, u_5);
            return (_e102 * ((((s_21 * s_21) * (3.0 - (2.0 * s_21))) * 0.92) * reachK));
        }
        return (_e102 * ((0.2 * smoothstep(0.0, 0.62, u_5)) * reachK));
    }
    return (0.0).xx;
}

float2 deathOffset(Particle p_11, Sway st_5)
{
    float2 off = (float2)0;
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;

    float ease = (1.0 - smoothstep(0.0, 0.35, p_11.age));
    if ((ease <= 0.0)) {
        return (0.0).xx;
    }
    uint _e12 = st_5.visOff;
    off = float2(f16tof32(_e12), f16tof32((_e12) >> 16));
    uint m_3 = (st_5.actInfo & 15u);
    uint _e18 = st_5.actTime;
    float2 aT_1 = float2(f16tof32(_e18), f16tof32((_e18) >> 16));
    uint k_8 = (st_5.look & 1023u);
    if ((m_3 >= 1u)) {
        local_24 = (m_3 <= 4u);
    } else {
        local_24 = false;
    }
    bool _e30 = local_24;
    if (_e30) {
        local_25 = (aT_1.y > 0.01);
    } else {
        local_25 = false;
    }
    bool _e37 = local_25;
    if (_e37) {
        local_26 = (aT_1.x < aT_1.y);
    } else {
        local_26 = false;
    }
    bool _e44 = local_26;
    if (_e44) {
        float _e48 = asfloat(genomes.Load(124+k_8*224));
        float myR_2 = ((0.085 * _e48) * (1.0 - (0.12 * float(((st_5.look >> 10u) & 3u)))));
        float2 _e62 = off;
        const float2 _e72 = wrapd((st_5.actTarget - p_11.pos));
        const float2 _e83 = actLungeStep(m_3, clamp((aT_1.x / aT_1.y), 0.0, 1.0), _e72, myR_2, ((float(((st_5.actInfo >> 12u) & 255u)) / 255.0) * 0.4));
        off = (_e62 + _e83);
    }
    if (((st_5.look & LOOK_BORN) != 0u)) {
        float2 _e90 = off;
        uint _e91 = st_5.shift;
        off = (_e90 + float2(f16tof32(_e91), f16tof32((_e91) >> 16)));
    }
    float2 _e94 = off;
    return (_e94 * ease);
}

float2 drawnPosWith(Particle p_12, Sway st_6, bool hasSt_4)
{
    float2 pos = (float2)0;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;
    bool local_32 = (bool)0;
    bool local_33 = (bool)0;
    bool local_34 = (bool)0;

    if ((p_12.kind >= FIRST_LIFE)) {
        if (hasSt_4) {
            uint _e7 = st_6.visOff;
            const float2 _e10 = actLungeOffset(p_12, st_6);
            pos = ((p_12.pos + float2(f16tof32(_e7), f16tof32((_e7) >> 16))) + _e10);
            const float _e14 = birthDur(p_12.id);
            if (((p_12.info & 15u) == 9u)) {
                local_27 = (p_12.age < _e14);
            } else {
                local_27 = false;
            }
            bool _e25 = local_27;
            if (_e25) {
                local_28 = ((st_6.look & LOOK_BORN) != 0u);
            } else {
                local_28 = false;
            }
            bool _e34 = local_28;
            if (_e34) {
                float2 _e35 = pos;
                uint _e36 = st_6.shift;
                pos = (_e35 + (float2(f16tof32(_e36), f16tof32((_e36) >> 16)) * (1.0 - smoothstep(0.85, 1.0, (p_12.age / _e14)))));
            }
            float2 _e47 = pos;
            return _e47;
        }
    } else {
        if ((p_12.kind == HUSK)) {
            local_29 = (p_12.age < 2.56);
        } else {
            local_29 = false;
        }
        bool _e57 = local_29;
        if (_e57) {
            local_30 = ((p_12.info & 15u) != 11u);
        } else {
            local_30 = false;
        }
        bool _e66 = local_30;
        if (_e66) {
            if ((st_6.id == p_12.id)) {
                local_31 = ((st_6.look & 1023u) >= FIRST_LIFE);
            } else {
                local_31 = false;
            }
            bool _e78 = local_31;
            if (_e78) {
                const float2 _e80 = deathOffset(p_12, st_6);
                const float2 _e82 = actLungeOffset(p_12, st_6);
                return ((p_12.pos + _e80) + _e82);
            }
        } else {
            if ((p_12.kind == SILT)) {
                local_32 = ((p_12.info & 15u) == 3u);
            } else {
                local_32 = false;
            }
            bool _e95 = local_32;
            if (_e95) {
                local_33 = (p_12.age < 0.4);
            } else {
                local_33 = false;
            }
            bool _e102 = local_33;
            if (_e102) {
                if ((st_6.id == p_12.id)) {
                    local_34 = ((st_6.actInfo & 15u) == 8u);
                } else {
                    local_34 = false;
                }
                bool _e114 = local_34;
                if (_e114) {
                    const float2 _e118 = wrapd((st_6.actTarget - p_12.pos));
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

float2 drawnPos(Particle p_13)
{
    bool local_35 = (bool)0;
    bool local_36 = (bool)0;
    bool local_37 = (bool)0;
    bool local_38 = (bool)0;
    bool local_39 = (bool)0;

    if ((p_13.kind >= FIRST_LIFE)) {
        const Sway _e4 = swayOf(p_13);
        const float2 _e8 = drawnPosWith(p_13, _e4, (_e4.id == p_13.id));
        return _e8;
    }
    if ((p_13.kind == HUSK)) {
        local_35 = (p_13.age < 2.56);
    } else {
        local_35 = false;
    }
    bool _e18 = local_35;
    if (_e18) {
        local_36 = ((p_13.info & 15u) != 11u);
    } else {
        local_36 = false;
    }
    bool _e27 = local_36;
    if (!(_e27)) {
        if ((p_13.kind == SILT)) {
            local_38 = ((p_13.info & 15u) == 3u);
        } else {
            local_38 = false;
        }
        bool _e42 = local_38;
        if (_e42) {
            local_39 = (p_13.age < 0.4);
        } else {
            local_39 = false;
        }
        bool _e49 = local_39;
        local_37 = _e49;
    } else {
        local_37 = true;
    }
    bool _e51 = local_37;
    if (_e51) {
        const Sway _e53 = swayAt(p_13.id);
        const float2 _e55 = drawnPosWith(p_13, _e53, false);
        return _e55;
    }
    return p_13.pos;
}

float dryShown(Particle p_14)
{
    float _e3 = view.level;
    if ((_e3 >= 1.0)) {
        return 0.0;
    }
    const float _e9 = blockAt(524288u, p_14.pos);
    float _e12 = view.level;
    return smoothstep(0.0, 0.012, (_e9 - _e12));
}

float cellRadiusWith(Particle p_15, float gSize, float gReproE, uint index_2, Sway st_7, bool hasSt_5)
{
    float size_2 = (float)0;
    bool local_40 = (bool)0;
    bool local_41 = (bool)0;

    const uint _e7 = roleOf(p_15.info);
    size_2 = (gSize * (1.0 - (0.12 * float(_e7))));
    float _e17 = view.pointSize;
    float _e18 = size_2;
    const float _e20 = detailLOD((_e17 * _e18));
    float _e21 = size_2;
    float _e22 = size_2;
    const float _e23 = packFitWith(p_15, index_2, _e22, st_7, hasSt_5);
    size_2 = (_e21 * _e23);
    if ((_e20 > 0.0)) {
        float _e27 = size_2;
        const Anim _e28 = animOfWith(p_15, gReproE, st_7, hasSt_5);
        const float _e29 = animScale(_e28);
        size_2 = (_e27 * _e29);
    }
    float _e31 = size_2;
    const float _e32 = dryShown(p_15);
    size_2 = (_e31 * (1.0 - (0.22 * _e32)));
    float _e40 = view.pointSize;
    float _e41 = size_2;
    const float _e43 = detailLOD((_e40 * _e41));
    float grow_2 = (1.0 - _e43);
    const bool _e46 = focusPass(p_15, index_2);
    if (!(_e46)) {
        float _e48 = size_2;
        size_2 = (_e48 * 0.7);
    } else {
        uint _e53 = view.focusOn;
        if ((_e53 == 1u)) {
            float _e56 = size_2;
            size_2 = (_e56 * (1.0 + (0.12 * grow_2)));
        }
    }
    uint _e64 = view.memberN;
    if ((_e64 > 0u)) {
        uint _e72 = view.memberKind;
        local_40 = (p_15.kind == _e72);
    } else {
        local_40 = false;
    }
    bool _e75 = local_40;
    if (_e75) {
        const bool _e79 = isMember(p_15.id);
        local_41 = _e79;
    } else {
        local_41 = false;
    }
    bool _e81 = local_41;
    if (_e81) {
        float _e82 = size_2;
        size_2 = (_e82 * (1.0 + (0.15 * grow_2)));
    }
    uint _e91 = view.selId;
    if ((p_15.id == _e91)) {
        float _e93 = size_2;
        float _e94 = size_2;
        size_2 = lerp(_e93, (max(_e94, 1.2) * 1.5), grow_2);
    }
    float _e102 = view.pointSize;
    float _e103 = size_2;
    return max((_e102 * _e103), 0.9);
}

float cellRadius(Particle p_16, Genome g_8, uint index_3)
{
    const Sway _e3 = swayOf(p_16);
    const float _e9 = cellRadiusWith(p_16, g_8.size, g_8.reproE, index_3, _e3, (_e3.id == p_16.id));
    return _e9;
}

bool bondTail(uint k_3, uint info_7)
{
    bool local_42 = (bool)0;
    bool local_43 = (bool)0;
    bool local_44 = (bool)0;

    uint _e6 = asuint(genomes.Load(0+48+k_3*224));
    if ((_e6 < 2147483648u)) {
        float _e14 = asfloat(genomes.Load(176+k_3*224));
        local_42 = (_e14 > 0.15);
    } else {
        local_42 = false;
    }
    bool _e18 = local_42;
    if (_e18) {
        float _e25 = asfloat(genomes.Load(0+208+k_3*224));
        local_43 = (_e25 > 0.0);
    } else {
        local_43 = false;
    }
    bool _e29 = local_43;
    if (_e29) {
        const uint _e32 = orderOf(info_7);
        local_44 = (_e32 == 2u);
    } else {
        local_44 = false;
    }
    bool _e36 = local_44;
    return _e36;
}

uint bondKindOf(uint kp, uint kq, uint infoP, uint infoQ)
{
    bool local_45 = (bool)0;
    bool local_46 = (bool)0;
    uint m = (uint)0;
    bool local_47 = (bool)0;
    bool local_48 = (bool)0;
    uint k_4 = (uint)0;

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
        local_45 = _e34;
    } else {
        local_45 = true;
    }
    bool _e36 = local_45;
    if (!(_e36)) {
        const bool _e40 = bondTail(kq, infoQ);
        local_46 = _e40;
    } else {
        local_46 = true;
    }
    bool _e42 = local_46;
    if (_e42) {
        float _e49 = asfloat(genomes.Load(0+192+kp*224));
        return ((_e49 > 0.0) ? BOND_STALK : BOND_HYPHA);
    }
    m = ((tight > 0.25) ? 2u : 0u);
    Genome _e61 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(kp*224+0+0)), asuint(genomes.Load4(kp*224+0+16)), asuint(genomes.Load4(kp*224+0+32))), asuint(genomes.Load4(kp*224+48)), asfloat(genomes.Load(kp*224+64)), asfloat(genomes.Load(kp*224+68)), asfloat(genomes.Load(kp*224+72)), asfloat(genomes.Load(kp*224+76)), asfloat(genomes.Load(kp*224+80)), asfloat(genomes.Load(kp*224+84)), asfloat(genomes.Load(kp*224+88)), asfloat(genomes.Load(kp*224+92)), asfloat(genomes.Load(kp*224+96)), asfloat(genomes.Load(kp*224+100)), asfloat(genomes.Load(kp*224+104)), asfloat(genomes.Load(kp*224+108)), asfloat(genomes.Load(kp*224+112)), asfloat(genomes.Load(kp*224+116)), asfloat(genomes.Load(kp*224+120)), asfloat(genomes.Load(kp*224+124)), asfloat(genomes.Load(kp*224+128)), asfloat(genomes.Load(kp*224+132)), asfloat(genomes.Load(kp*224+136)), asfloat(genomes.Load(kp*224+140)), asfloat(genomes.Load(kp*224+144)), asfloat(genomes.Load(kp*224+148)), asfloat(genomes.Load(kp*224+152)), asuint(genomes.Load(kp*224+156)), asuint(genomes.Load(kp*224+160)), asuint(genomes.Load(kp*224+164)), asfloat(genomes.Load(kp*224+168)), asuint(genomes.Load(kp*224+172)), asfloat(genomes.Load(kp*224+176)), asfloat(genomes.Load(kp*224+180)), asfloat(genomes.Load(kp*224+184)), asfloat(genomes.Load(kp*224+188)), asfloat(genomes.Load4(kp*224+192)), asfloat(genomes.Load4(kp*224+208)));
    const uint _e63 = choosePlan(_e61, 0u);
    if (!((_e63 == 3u))) {
        local_47 = (_e63 == 5u);
    } else {
        local_47 = true;
    }
    bool _e72 = local_47;
    if (!(_e72)) {
        local_48 = (_e63 == 6u);
    } else {
        local_48 = true;
    }
    bool _e79 = local_48;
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
    k_4 = naga_mod(_e119, countbits(_e120));
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e133 = k_4;
            k_4 = (_e133 - 1u);
        }
        loop_init_3 = false;
        uint _e124 = k_4;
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

uint bondSp(uint k_5)
{
    uint _e5 = asuint(focus.Load((65568u + k_5)*4));
    return _e5;
}

uint bondKind(Particle p_17, Particle q_13)
{
    bool local_49 = (bool)0;
    bool local_50 = (bool)0;
    bool local_51 = (bool)0;

    float _e4 = view.bond;
    if ((_e4 >= 0.0)) {
        float _e9 = view.bond;
        return min(naga_f2u32(_e9), 7u);
    }
    if ((p_17.kind != q_13.kind)) {
        const uint _e20 = bondKindOf(p_17.kind, q_13.kind, p_17.info, q_13.info);
        return _e20;
    }
    const uint _e22 = bondSp(p_17.kind);
    uint own = (_e22 & 255u);
    if ((own != BOND_WALL)) {
        local_49 = ((_e22 & 256u) != 0u);
    } else {
        local_49 = false;
    }
    bool _e34 = local_49;
    if (_e34) {
        const uint _e38 = orderOf(p_17.info);
        if (!((_e38 == 2u))) {
            const uint _e45 = orderOf(q_13.info);
            local_51 = (_e45 == 2u);
        } else {
            local_51 = true;
        }
        bool _e49 = local_51;
        local_50 = _e49;
    } else {
        local_50 = false;
    }
    bool _e51 = local_50;
    if (_e51) {
        return ((_e22 >> 9u) & 7u);
    }
    return own;
}

float3 bondGlass(float3 c)
{
    return (float3(0.9, 1.01, 1.19) * dot(c, float3(0.2126, 0.7152, 0.0722)));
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

float2 bodyTangent(uint index_4, uint exclude, float2 chord, bool outgoing)
{
    bool local_52 = (bool)0;
    bool local_53 = (bool)0;

    float len_1 = length(chord);
    float _e7 = view.linkR;
    float reach_5 = (min(len_1, (_e7 * 0.55)) / 3.0);
    float2 straight = (chord * (reach_5 / len_1));
    uint4 it_3 = asuint(intent.Load4(index_4*16));
    if (!((it_3.z == exclude))) {
        local_52 = (it_3.z == NONE);
    } else {
        local_52 = true;
    }
    bool _e29 = local_52;
    uint other = (_e29 ? it_3.w : it_3.z);
    if (!((other == NONE))) {
        local_53 = (other == exclude);
    } else {
        local_53 = true;
    }
    bool _e38 = local_53;
    if (_e38) {
        return straight;
    }
    Particle p_20 = ConstructParticle(asfloat(parts.Load2(index_4*40+0)), asfloat(parts.Load2(index_4*40+8)), asuint(parts.Load(index_4*40+16)), asfloat(parts.Load(index_4*40+20)), asfloat(parts.Load(index_4*40+24)), asuint(parts.Load(index_4*40+28)), asuint(parts.Load(index_4*40+32)), asuint(parts.Load(index_4*40+36)));
    uint _e45 = asuint(parts.Load(16+other*40));
    if ((_e45 != p_20.kind)) {
        return straight;
    }
    float2 _e51 = asfloat(parts.Load2(0+other*40));
    const float2 _e54 = wrapd((_e51 - p_20.pos));
    float2 offset = (_e54 * (outgoing ? -1.0 : 1.0));
    float2 tangent = (chord + offset);
    float bend_1 = smoothstep(-0.5, -0.1, (dot(offset, chord) / max((length(offset) * len_1), 1e-9)));
    if ((bend_1 <= 0.0)) {
        return straight;
    }
    const float2 _e71 = dirz(tangent);
    return lerp(straight, (_e71 * reach_5), bend_1);
}

float netLOD()
{
    float _e2 = view.pointSize;
    uint _e8 = view.detail;
    return (smoothstep(6.0, 14.0, _e2) * float(_e8));
}

float4 threadNetWays(BondEnds e, bool net)
{
    float4 ways = (0.0).xxxx;
    uint j_2 = 0u;

    float2 u_6 = (e.dq / (max(length(e.dq), 1e-5)).xx);
    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_4) {
            uint _e87 = j_2;
            j_2 = (_e87 + 1u);
        }
        loop_init_4 = false;
        uint _e14 = j_2;
        if ((_e14 < 2u)) {
        } else {
            break;
        }
        {
            uint _e19 = j_2;
            uint index_6 = ((_e19 == 1u) ? e.n : e.index);
            Particle _e25 = ConstructParticle(asfloat(parts.Load2(index_6*40+0)), asfloat(parts.Load2(index_6*40+8)), asuint(parts.Load(index_6*40+16)), asfloat(parts.Load(index_6*40+20)), asfloat(parts.Load(index_6*40+24)), asuint(parts.Load(index_6*40+28)), asuint(parts.Load(index_6*40+32)), asuint(parts.Load(index_6*40+36)));
            const float2 _e26 = bodyDirection(index_6, _e25);
            uint _e28 = j_2;
            float2 out_ = ((_e28 == 1u) ? -(u_6) : u_6);
            float ps = clamp((dot(_e26, out_) / 0.3), -1.0, 1.0);
            const float2 _e44 = dirz(((_e26 * ps) + (out_ * (1.0 - abs(ps)))));
            float _e46 = bondPair;
            uint _e47 = j_2;
            float arc = (0.45 * ((2.0 * frac((_e46 * (5.17 + (3.71 * float(_e47)))))) - 1.0));
            float2 way = (net ? out_ : float2(((_e44.x * cos(arc)) - (_e44.y * sin(arc))), ((_e44.x * sin(arc)) + (_e44.y * cos(arc)))));
            uint _e77 = j_2;
            if ((_e77 == 0u)) {
                float4 _e80 = ways;
                ways = float4(way, _e80.zw);
            } else {
                float4 _e83 = ways;
                ways = float4(_e83.xy, way);
            }
        }
    }
    float4 _e89 = ways;
    return _e89;
}

float4 treeWays(BondEnds e_1)
{
    bool local_54 = (bool)0;
    Particle m_1 = (Particle)0;
    Particle d_1 = (Particle)0;
    float2 hM = (float2)0;
    bool local_55 = (bool)0;
    bool local_56 = (bool)0;

    uint _e5 = asuint(intent.Load(8+e_1.index*16));
    bool qMom = (_e5 == e_1.n);
    if (!(qMom)) {
        uint _e15 = asuint(intent.Load(8+e_1.n*16));
        local_54 = (_e15 == e_1.index);
    } else {
        local_54 = true;
    }
    bool related = local_54;
    m_1 = e_1.p;
    d_1 = e_1.q;
    if (qMom) {
        m_1 = e_1.q;
        d_1 = e_1.p;
    }
    uint mi = (qMom ? e_1.n : e_1.index);
    float2 md = (qMom ? -(e_1.dq) : e_1.dq);
    float dist_3 = max(length(md), 1e-6);
    float2 hD = (md / (dist_3).xx);
    uint _e40 = m_1.kind;
    Genome gm = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e40*224+0+0)), asuint(genomes.Load4(_e40*224+0+16)), asuint(genomes.Load4(_e40*224+0+32))), asuint(genomes.Load4(_e40*224+48)), asfloat(genomes.Load(_e40*224+64)), asfloat(genomes.Load(_e40*224+68)), asfloat(genomes.Load(_e40*224+72)), asfloat(genomes.Load(_e40*224+76)), asfloat(genomes.Load(_e40*224+80)), asfloat(genomes.Load(_e40*224+84)), asfloat(genomes.Load(_e40*224+88)), asfloat(genomes.Load(_e40*224+92)), asfloat(genomes.Load(_e40*224+96)), asfloat(genomes.Load(_e40*224+100)), asfloat(genomes.Load(_e40*224+104)), asfloat(genomes.Load(_e40*224+108)), asfloat(genomes.Load(_e40*224+112)), asfloat(genomes.Load(_e40*224+116)), asfloat(genomes.Load(_e40*224+120)), asfloat(genomes.Load(_e40*224+124)), asfloat(genomes.Load(_e40*224+128)), asfloat(genomes.Load(_e40*224+132)), asfloat(genomes.Load(_e40*224+136)), asfloat(genomes.Load(_e40*224+140)), asfloat(genomes.Load(_e40*224+144)), asfloat(genomes.Load(_e40*224+148)), asfloat(genomes.Load(_e40*224+152)), asuint(genomes.Load(_e40*224+156)), asuint(genomes.Load(_e40*224+160)), asuint(genomes.Load(_e40*224+164)), asfloat(genomes.Load(_e40*224+168)), asuint(genomes.Load(_e40*224+172)), asfloat(genomes.Load(_e40*224+176)), asfloat(genomes.Load(_e40*224+180)), asfloat(genomes.Load(_e40*224+184)), asfloat(genomes.Load(_e40*224+188)), asfloat(genomes.Load4(_e40*224+192)), asfloat(genomes.Load4(_e40*224+208)));
    hM = hD;
    if (related) {
        if (!((gm.dev.x >= 2147483648u))) {
            uint _e54 = m_1.info;
            const bool _e55 = tailCell(gm, _e54);
            local_56 = _e55;
        } else {
            local_56 = true;
        }
        bool _e57 = local_56;
        local_55 = _e57;
    } else {
        local_55 = false;
    }
    bool _e59 = local_55;
    if (_e59) {
        Particle _e60 = m_1;
        const float2 _e61 = bodyDirection(mi, _e60);
        hM = _e61;
    }
    float _e63 = hM.x;
    float _e67 = hM.y;
    float2 _e71 = hM;
    const float _e73 = atan2z(((_e63 * hD.y) - (_e67 * hD.x)), dot(_e71, hD));
    uint _e81 = d_1.info;
    const uint _e82 = turnOf(_e81);
    float a_9 = ((_e82 != 0u) ? -(clamp((0.4 * _e73), -0.5, 0.5)) : 0.0);
    float2 dirM = float2(((hD.x * cos(a_9)) - (hD.y * sin(a_9))), ((hD.x * sin(a_9)) + (hD.y * cos(a_9))));
    treeWay = float4(float(qMom), 0.0, dirM);
    return (qMom ? float4(-(hD), dirM) : float4(dirM, -(hD)));
}

float padPoleOf(uint plan)
{
    switch(plan) {
        case 3u: {
            return 0.8;
        }
        case 5u: {
            return 0.92;
        }
        case 6u: {
            return 0.88;
        }
        case 10u: {
            return 0.88;
        }
        case 11u: {
            return 1.0;
        }
        default: {
            return 0.0;
        }
    }
}

float2 padPole(uint index_5, Particle p_18, float r, float2 toward)
{
    Genome g_12 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_18.kind*224+0+0)), asuint(genomes.Load4(p_18.kind*224+0+16)), asuint(genomes.Load4(p_18.kind*224+0+32))), asuint(genomes.Load4(p_18.kind*224+48)), asfloat(genomes.Load(p_18.kind*224+64)), asfloat(genomes.Load(p_18.kind*224+68)), asfloat(genomes.Load(p_18.kind*224+72)), asfloat(genomes.Load(p_18.kind*224+76)), asfloat(genomes.Load(p_18.kind*224+80)), asfloat(genomes.Load(p_18.kind*224+84)), asfloat(genomes.Load(p_18.kind*224+88)), asfloat(genomes.Load(p_18.kind*224+92)), asfloat(genomes.Load(p_18.kind*224+96)), asfloat(genomes.Load(p_18.kind*224+100)), asfloat(genomes.Load(p_18.kind*224+104)), asfloat(genomes.Load(p_18.kind*224+108)), asfloat(genomes.Load(p_18.kind*224+112)), asfloat(genomes.Load(p_18.kind*224+116)), asfloat(genomes.Load(p_18.kind*224+120)), asfloat(genomes.Load(p_18.kind*224+124)), asfloat(genomes.Load(p_18.kind*224+128)), asfloat(genomes.Load(p_18.kind*224+132)), asfloat(genomes.Load(p_18.kind*224+136)), asfloat(genomes.Load(p_18.kind*224+140)), asfloat(genomes.Load(p_18.kind*224+144)), asfloat(genomes.Load(p_18.kind*224+148)), asfloat(genomes.Load(p_18.kind*224+152)), asuint(genomes.Load(p_18.kind*224+156)), asuint(genomes.Load(p_18.kind*224+160)), asuint(genomes.Load(p_18.kind*224+164)), asfloat(genomes.Load(p_18.kind*224+168)), asuint(genomes.Load(p_18.kind*224+172)), asfloat(genomes.Load(p_18.kind*224+176)), asfloat(genomes.Load(p_18.kind*224+180)), asfloat(genomes.Load(p_18.kind*224+184)), asfloat(genomes.Load(p_18.kind*224+188)), asfloat(genomes.Load4(p_18.kind*224+192)), asfloat(genomes.Load4(p_18.kind*224+208)));
    float _e10 = view.ppu;
    float rw = (r / _e10);
    const uint _e13 = roleOf(p_18.info);
    const uint _e14 = choosePlan(g_12, _e13);
    const float _e15 = padPoleOf(_e14);
    const float2 _e16 = dirz(toward);
    float2 edge_2 = (_e16 * (rw * 0.75));
    if ((_e15 > 0.0)) {
        const float2 _e22 = bodyDirection(index_5, p_18);
        const float2 _e23 = dirz(toward);
        float ps_1 = clamp((dot(_e22, _e23) / 0.3), -1.0, 1.0);
        const float2 _e31 = morphOf(g_12);
        const float _e34 = bodyAspect(_e31, g_12.swim, 0.0);
        return lerp(edge_2, (_e22 * (((rw * _e15) * _e34) * ((ps_1 >= 0.0) ? 1.0 : -1.0))), abs(ps_1));
    }
    return edge_2;
}

float4 bondAnchorPad(BondEnds e_2)
{
    const float2 _e5 = padPole(e_2.index, e_2.p, e_2.rp, e_2.dq);
    const float2 _e11 = padPole(e_2.n, e_2.q, e_2.rq, -(e_2.dq));
    return float4(_e5, _e11);
}

float2 bondReach(BondEnds e_3, float4 ways_1)
{
    float2 reach = (0.0).xx;
    uint j_3 = 0u;
    float r_1 = (float)0;
    uint k_6 = (uint)0;

    uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
        loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e128 = j_3;
            j_3 = (_e128 + 1u);
        }
        loop_init_5 = false;
        uint _e7 = j_3;
        if ((_e7 < 2u)) {
        } else {
            break;
        }
        {
            uint _e12 = j_3;
            uint index_7 = ((_e12 == 1u) ? e_3.n : e_3.index);
            Particle c_6 = ConstructParticle(asfloat(parts.Load2(index_7*40+0)), asfloat(parts.Load2(index_7*40+8)), asuint(parts.Load(index_7*40+16)), asfloat(parts.Load(index_7*40+20)), asfloat(parts.Load(index_7*40+24)), asuint(parts.Load(index_7*40+28)), asuint(parts.Load(index_7*40+32)), asuint(parts.Load(index_7*40+36)));
            uint _e21 = j_3;
            float rpx = ((_e21 == 1u) ? e_3.rq : e_3.rp);
            Genome g_13 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(c_6.kind*224+0+0)), asuint(genomes.Load4(c_6.kind*224+0+16)), asuint(genomes.Load4(c_6.kind*224+0+32))), asuint(genomes.Load4(c_6.kind*224+48)), asfloat(genomes.Load(c_6.kind*224+64)), asfloat(genomes.Load(c_6.kind*224+68)), asfloat(genomes.Load(c_6.kind*224+72)), asfloat(genomes.Load(c_6.kind*224+76)), asfloat(genomes.Load(c_6.kind*224+80)), asfloat(genomes.Load(c_6.kind*224+84)), asfloat(genomes.Load(c_6.kind*224+88)), asfloat(genomes.Load(c_6.kind*224+92)), asfloat(genomes.Load(c_6.kind*224+96)), asfloat(genomes.Load(c_6.kind*224+100)), asfloat(genomes.Load(c_6.kind*224+104)), asfloat(genomes.Load(c_6.kind*224+108)), asfloat(genomes.Load(c_6.kind*224+112)), asfloat(genomes.Load(c_6.kind*224+116)), asfloat(genomes.Load(c_6.kind*224+120)), asfloat(genomes.Load(c_6.kind*224+124)), asfloat(genomes.Load(c_6.kind*224+128)), asfloat(genomes.Load(c_6.kind*224+132)), asfloat(genomes.Load(c_6.kind*224+136)), asfloat(genomes.Load(c_6.kind*224+140)), asfloat(genomes.Load(c_6.kind*224+144)), asfloat(genomes.Load(c_6.kind*224+148)), asfloat(genomes.Load(c_6.kind*224+152)), asuint(genomes.Load(c_6.kind*224+156)), asuint(genomes.Load(c_6.kind*224+160)), asuint(genomes.Load(c_6.kind*224+164)), asfloat(genomes.Load(c_6.kind*224+168)), asuint(genomes.Load(c_6.kind*224+172)), asfloat(genomes.Load(c_6.kind*224+176)), asfloat(genomes.Load(c_6.kind*224+180)), asfloat(genomes.Load(c_6.kind*224+184)), asfloat(genomes.Load(c_6.kind*224+188)), asfloat(genomes.Load4(c_6.kind*224+192)), asfloat(genomes.Load4(c_6.kind*224+208)));
            const float2 _e29 = bodyDirection(index_7, c_6);
            uint _e32 = j_3;
            float2 way_1 = ((_e32 == 1u) ? ways_1.zw : ways_1.xy);
            const Sway _e36 = swayOf(c_6);
            uint _e38 = _e36.vel;
            float _e47 = view.ppu;
            float radii = ((length(((_e36.id == c_6.id) ? float2(f16tof32(_e38), f16tof32((_e38) >> 16)) : c_6.vel)) * _e47) / rpx);
            float pace_1 = (((1.0 - exp((-(radii) * 0.25))) * (1.0 - (0.75 * min(g_13.calcify, 1.0)))) * (((c_6.info & 15u) == CYST) ? 0.0 : 1.0));
            const float2 _e73 = morphOf(g_13);
            const float _e75 = bodyAspect(_e73, g_13.swim, pace_1);
            const float2 _e76 = localPoint(way_1, _e29);
            float2 m_4 = (_e76 * float2((1.0 / _e75), _e75));
            float mm = max(length(m_4), 0.05);
            const uint _e85 = roleOf(c_6.info);
            const uint _e86 = choosePlan(g_13, _e85);
            r_1 = 0.6;
            k_6 = 0u;
            uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
            bool loop_init_6 = true;
            while(true) {
                if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
                loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
                if (!loop_init_6) {
                    uint _e108 = k_6;
                    k_6 = (_e108 + 1u);
                }
                loop_init_6 = false;
                uint _e91 = k_6;
                if ((_e91 < 2u)) {
                } else {
                    break;
                }
                {
                    float _e94 = r_1;
                    float _e95 = r_1;
                    float _e99 = view.anim;
                    const float _e101 = bodySD((m_4 * _e95), _e86, _e73, _e99, g_13.calcify);
                    r_1 = clamp((_e94 - (_e101 / mm)), 0.15, 1.6);
                }
            }
            uint _e110 = j_3;
            if ((_e110 == 0u)) {
                float _e114 = r_1;
                float _e118 = view.ppu;
                reach.x = ((_e114 * rpx) / _e118);
            } else {
                float _e121 = r_1;
                float _e125 = view.ppu;
                reach.y = ((_e121 * rpx) / _e125);
            }
        }
    }
    float2 _e130 = reach;
    return _e130;
}

float4 threadNetAt(BondEnds e_4, float4 ways_2, float2 reach_1, bool net_1)
{
    float _e11 = view.ppu;
    float inset = (net_1 ? ((0.15 * min(e_4.rp, e_4.rq)) / _e11) : 0.0);
    float _e26 = view.pointSize;
    const float _e27 = bondLOD(_e26);
    const float _e28 = netLOD();
    return (float4((ways_2.xy * (reach_1.x - inset)), (ways_2.zw * (reach_1.y - inset))) * (net_1 ? _e28 : _e27));
}

float4 treeAt(BondEnds e_5, float2 reach_2, bool cup)
{
    bool local_57 = (bool)0;

    float _e5 = treeWay.x;
    bool qMom_1 = (_e5 > 0.5);
    float4 _e9 = treeWay;
    float2 dirM_1 = _e9.zw;
    float dist_4 = max(length(e_5.dq), 1e-6);
    float2 hD_1 = ((qMom_1 ? -(e_5.dq) : e_5.dq) / (dist_4).xx);
    float rM = (qMom_1 ? reach_2.y : reach_2.x);
    float rD_1 = (qMom_1 ? reach_2.x : reach_2.y);
    float _e32 = view.ppu;
    float wM = ((qMom_1 ? e_5.rq : e_5.rp) / _e32);
    float _e39 = view.ppu;
    float wD = ((qMom_1 ? e_5.rp : e_5.rq) / _e39);
    float k_9 = min(1.0, (dist_4 / max((rM + rD_1), 1e-6)));
    float2 atM = (dirM_1 * (max((rM - (0.08 * wM)), 0.0) * k_9));
    float _e62 = asfloat(genomes.Load(152+(qMom_1 ? e_5.p.kind : e_5.q.kind)*224));
    bool clear = (_e62 > 0.55);
    if (cup) {
        local_57 = clear;
    } else {
        local_57 = false;
    }
    bool _e79 = local_57;
    float2 atD = (_e79 ? (hD_1 * (wD * 0.45)) : (-(hD_1) * (max((rD_1 - (0.08 * wD)), 0.0) * k_9)));
    float _e89 = view.ppu;
    float _e93 = view.ppu;
    treeBond = float4(float(qMom_1), (max(0.0, ((dist_4 - rM) - rD_1)) * _e89), (wD * _e93), float(clear));
    return (qMom_1 ? float4(atD, atM) : float4(atM, atD));
}

int naga_neg(int val) {
    return asint(-asuint(val));
}

float stalkFold(float f)
{
    bool local_58 = (bool)0;

    uint b_4 = asuint((abs((f * 6.2831855)) / 6.2831855));
    int k_10 = asint(asuint(int(135)) - asuint(int((b_4 >> 23u))));
    if (!((k_10 <= int(0)))) {
        local_58 = (k_10 >= int(32));
    } else {
        local_58 = true;
    }
    bool _e20 = local_58;
    if (_e20) {
        return 0.0;
    }
    uint _e28 = view.wraps;
    return ldexp(float(((((b_4 & 8388607u) | 8388608u) * _e28) & ((1u << uint(k_10)) - 1u))), naga_neg(k_10));
}

float4 bondAnchorStalk(BondEnds e_6, float4 at_1)
{
    Particle d_2 = (Particle)0;

    d_2 = e_6.q;
    float _e6 = treeBond.x;
    if ((_e6 > 0.5)) {
        d_2 = e_6.p;
    }
    uint _e12 = d_2.kind;
    Genome g_14 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e12*224+0+0)), asuint(genomes.Load4(_e12*224+0+16)), asuint(genomes.Load4(_e12*224+0+32))), asuint(genomes.Load4(_e12*224+48)), asfloat(genomes.Load(_e12*224+64)), asfloat(genomes.Load(_e12*224+68)), asfloat(genomes.Load(_e12*224+72)), asfloat(genomes.Load(_e12*224+76)), asfloat(genomes.Load(_e12*224+80)), asfloat(genomes.Load(_e12*224+84)), asfloat(genomes.Load(_e12*224+88)), asfloat(genomes.Load(_e12*224+92)), asfloat(genomes.Load(_e12*224+96)), asfloat(genomes.Load(_e12*224+100)), asfloat(genomes.Load(_e12*224+104)), asfloat(genomes.Load(_e12*224+108)), asfloat(genomes.Load(_e12*224+112)), asfloat(genomes.Load(_e12*224+116)), asfloat(genomes.Load(_e12*224+120)), asfloat(genomes.Load(_e12*224+124)), asfloat(genomes.Load(_e12*224+128)), asfloat(genomes.Load(_e12*224+132)), asfloat(genomes.Load(_e12*224+136)), asfloat(genomes.Load(_e12*224+140)), asfloat(genomes.Load(_e12*224+144)), asfloat(genomes.Load(_e12*224+148)), asfloat(genomes.Load(_e12*224+152)), asuint(genomes.Load(_e12*224+156)), asuint(genomes.Load(_e12*224+160)), asuint(genomes.Load(_e12*224+164)), asfloat(genomes.Load(_e12*224+168)), asuint(genomes.Load(_e12*224+172)), asfloat(genomes.Load(_e12*224+176)), asfloat(genomes.Load(_e12*224+180)), asfloat(genomes.Load(_e12*224+184)), asfloat(genomes.Load(_e12*224+188)), asfloat(genomes.Load4(_e12*224+192)), asfloat(genomes.Load4(_e12*224+208)));
    float _e20 = view.sun.w;
    const float _e24 = stalkFold(g_14.beat.y);
    uint _e29 = d_2.info;
    const uint _e30 = genOf(_e29);
    float cyc = frac((((g_14.beat.y * _e20) + _e24) - ((g_14.beat.z * (float(_e30) - 0.5)) * 0.15915494)));
    float fire = (smoothstep(0.0, 0.08, cyc) * (1.0 - smoothstep(0.15, 0.55, cyc)));
    const float _e54 = willOf(e_6.p.info);
    const float _e57 = willOf(e_6.q.info);
    treeBond.z = (((fire * 0.5) * (_e54 + _e57)) * clamp((g_14.beat.x * 2.5), 0.0, 1.0));
    uint _e69 = d_2.info;
    const Grow _e70 = growAt(g_14, _e69);
    if ((_e70.every == 0u)) {
        float _e78 = treeBond.z;
        treeBond.z = -(_e78);
    }
    return at_1;
}

float4 bondAnchor(uint kind, BondEnds e_7)
{
    float4 ways_3 = (0.0).xxxx;

    const float _e16 = renderHash(((min(e_7.p.id, e_7.q.id) * 2654435769u) ^ max(e_7.p.id, e_7.q.id)));
    bondPair = _e16;
    switch(kind) {
        case 2u:
        case 6u: {
            float _e22 = view.pointSize;
            const float _e23 = bondLOD(_e22);
            const float _e24 = netLOD();
            if ((((kind == BOND_NET) ? _e24 : _e23) <= 0.0)) {
                return (0.0).xxxx;
            }
            const float4 _e34 = threadNetWays(e_7, (kind == BOND_NET));
            ways_3 = _e34;
            break;
        }
        case 4u:
        case 5u: {
            const float4 _e35 = treeWays(e_7);
            ways_3 = _e35;
            break;
        }
        case 3u: {
            const float4 _e36 = bondAnchorPad(e_7);
            return _e36;
        }
        default: {
            return (0.0).xxxx;
        }
    }
    float4 _e39 = ways_3;
    const float2 _e40 = bondReach(e_7, _e39);
    switch(kind) {
        case 2u:
        case 6u: {
            float4 _e41 = ways_3;
            const float4 _e44 = threadNetAt(e_7, _e41, _e40, (kind == BOND_NET));
            return _e44;
        }
        case 4u: {
            const float4 _e46 = treeAt(e_7, _e40, true);
            return _e46;
        }
        default: {
            const float4 _e48 = treeAt(e_7, _e40, false);
            const float4 _e49 = bondAnchorStalk(e_7, _e48);
            return _e49;
        }
    }
}

BondLook bondVtxThread(BondSeg s_13)
{
    bool local_59 = (bool)0;
    BondLook l = (BondLook)0;

    float _e3 = view.ppu;
    float w_2 = max((_e3 * 0.0009), 0.35);
    float dot_ = (min((0.05 * s_13.ends), 2.5) * s_13.lod);
    if (!((s_13.t < 0.01))) {
        local_59 = (s_13.t > 0.99);
    } else {
        local_59 = true;
    }
    bool atEnd = local_59;
    l.halfWidth = (atEnd ? max(((0.5 * w_2) + 1.0), (dot_ * 1.8)) : ((0.5 * w_2) + 1.0));
    const float3 _e45 = bondGlass(lerp(s_13.colP, s_13.colQ, s_13.t));
    float _e48 = view.lineGain;
    l.col = (_e45 * (((0.42 * _e48) * s_13.fade) * s_13.lod));
    l.cover = 0.0;
    float slack = smoothstep(0.0, 0.5, ((s_13.rest - s_13.len) / s_13.rest));
    float _e69 = bondPair;
    float _e79 = view.ppu;
    l.shift = (s_13.normal * (((((((((_e69 > 0.5) ? 0.09 : -0.09) * s_13.len) * _e79) * slack) * 4.0) * s_13.t) * (1.0 - s_13.t)) * s_13.lod));
    float _e96 = l.halfWidth;
    float _e101 = view.ppu;
    l.aux = float4((s_13.side * _e96), (s_13.len * _e101), dot_, w_2);
    BondLook _e104 = l;
    const BondLook bondlook = _e104;
    return bondlook;
}

float3 padGel(float3 col)
{
    return (float3(1.0, 0.97, 0.92) * dot(col, float3(0.2126, 0.7152, 0.0722)));
}

BondLook bondVtxPad(BondSeg s_14)
{
    BondLook l_1 = (BondLook)0;

    float _e4 = view.ppu;
    float lenPx_1 = (s_14.len * _e4);
    float blob = (max(1.0, (0.15 * s_14.ends)) * s_14.lod);
    float out_1 = (max((blob + 1.0), (0.5 * s_14.ends)) * (step(0.999, s_14.t) - step(s_14.t, 0.001)));
    l_1.halfWidth = ((lenPx_1 < (3.0 * blob)) ? ((blob + (1.5 * blob)) + 1.0) : 1.5);
    const float2 _e41 = dirz(s_14.tangent);
    l_1.shift = (_e41 * out_1);
    const float3 _e48 = padGel(lerp(s_14.colP, s_14.colQ, s_14.t));
    l_1.col = (_e48 * (s_14.fade * s_14.lod));
    l_1.cover = 0.0;
    float _e61 = l_1.halfWidth;
    l_1.aux = float4(((s_14.t * lenPx_1) + out_1), (s_14.side * _e61), lenPx_1, blob);
    BondLook _e64 = l_1;
    const BondLook bondlook_1 = _e64;
    return bondlook_1;
}

float cupHalf(float sm, float sB, float rD)
{
    float x_3 = clamp(((sm - sB) / rD), 0.0, 1.0);
    return ((0.8 * rD) * pow((x_3 * (2.0 - x_3)), 0.75));
}

BondLook bondVtxHypha(BondSeg s_15)
{
    BondLook l_2 = (BondLook)0;

    float _e7 = treeBond.x;
    float atMom = ((_e7 > 0.5) ? s_15.t : (1.0 - s_15.t));
    float w_3 = (max(0.5, (0.09 * s_15.ends)) * (1.0 + (0.35 * smoothstep(0.7, 1.0, atMom))));
    float stem = lerp(0.5, w_3, s_15.lod);
    float tube = smoothstep(1.5, 4.0, stem);
    float3 c_7 = lerp(s_15.colP, s_15.colQ, s_15.t);
    float _e44 = view.lineGain;
    float line_ = (((0.4 * (0.35 + (0.65 * s_15.strength))) * _e44) / (stem * 1.6));
    float _e51 = view.pointGain;
    float light = lerp(line_, (0.07 * _e51), tube);
    float _e57 = treeBond.y;
    float seen = ((smoothstep(0.5, 3.0, _e57) * s_15.fade) * s_15.lod);
    l_2.halfWidth = ((stem * 1.35) + 0.5);
    const float3 _e71 = bondGlass(c_7);
    float _e74 = treeBond.w;
    l_2.col = ((lerp(_e71, c_7, ((_e74 > 0.5) ? 0.0 : 0.25)) * seen) * light);
    l_2.cover = ((seen * tube) * 0.5);
    float _e90 = treeBond.x;
    float _e99 = view.ppu;
    l_2.aux = float4(stem, tube, ((_e90 > 0.5) ? -2.0 : -1.0), (s_15.len * _e99));
    float _e104 = treeBond.w;
    if ((_e104 > 0.5)) {
        float rD_2 = treeBond.z;
        float _e113 = view.ppu;
        float L = (s_15.len * _e113);
        float sm_1 = ((1.0 - atMom) * L);
        float sB_1 = max(0.0, (L - (rD_2 * 1.45)));
        float cup_2 = (smoothstep(10.0, 22.0, rD_2) * s_15.lod);
        const float _e135 = cupHalf(min(L, (sm_1 + (L / 6.0))), sB_1, rD_2);
        l_2.halfWidth = ((cup_2 > 0.0) ? (max((stem * 1.35), _e135) + 1.5) : stem);
        const float3 _e143 = bondGlass(c_7);
        l_2.col = ((_e143 * (s_15.fade * s_15.lod)) * light);
        l_2.cover = (((s_15.fade * s_15.lod) * tube) * 0.4);
        float _e159 = l_2.halfWidth;
        l_2.aux = float4((s_15.side * _e159), sm_1, sB_1, (rD_2 * cup_2));
    }
    BondLook _e163 = l_2;
    const BondLook bondlook_2 = _e163;
    return bondlook_2;
}

BondLook bondVtxStalk(BondSeg s_16)
{
    BondLook l_3 = (BondLook)0;

    float _e3 = treeBond.z;
    float c_8 = abs(_e3);
    float _e7 = treeBond.z;
    bool coil = (_e7 < 0.0);
    float hair = lerp(0.5, (max(0.5, (0.035 * s_16.ends)) * (1.0 + (0.3 * c_8))), s_16.lod);
    float kink = (((0.18 * s_16.ends) * c_8) * s_16.lod);
    float fold = max(4.0, ((0.3 * s_16.ends) * (coil ? (1.0 - (0.3 * c_8)) : 1.0)));
    l_3.halfWidth = ((hair + kink) + 1.0);
    float sheath = smoothstep(1.5, 4.0, hair);
    float _e51 = treeBond.y;
    float seen_1 = ((smoothstep(0.5, 3.0, _e51) * s_16.fade) * s_16.lod);
    float _e68 = view.lineGain;
    float line_1 = (((0.45 * (0.35 + (0.65 * s_16.strength))) * _e68) / (hair * 1.6));
    const float3 _e78 = bondGlass(lerp(s_16.colP, s_16.colQ, s_16.t));
    float _e82 = view.pointGain;
    l_3.col = ((_e78 * seen_1) * lerp(line_1, (0.05 * _e82), sheath));
    l_3.cover = ((seen_1 * sheath) * 0.3);
    float _e95 = view.ppu;
    l_3.aux = float4(hair, kink, ((s_16.len * _e95) / fold), (coil ? -(fold) : fold));
    BondLook _e101 = l_3;
    const BondLook bondlook_3 = _e101;
    return bondlook_3;
}

float netFoot(float d_3, float ends)
{
    return ((0.16 * ends) * exp((-(max((d_3 - (0.15 * ends)), 0.0)) / ((0.13 * ends) + 0.5))));
}

float3 netWhite(float3 c_1)
{
    float l_6 = dot(c_1, float3(0.2126, 0.7152, 0.0722));
    return lerp(((l_6 * 1.1)).xxx, c_1, 0.3);
}

BondLook bondVtxNet(BondSeg s_17)
{
    BondLook l_4 = (BondLook)0;

    float h_2 = bondPair;
    float _e5 = view.ppu;
    float w_4 = max(((_e5 * 0.0025) * lerp(0.2, 1.0, ((h_2 * h_2) * h_2))), 0.45);
    float _e19 = view.ppu;
    float lenPx_2 = (s_17.len * _e19);
    const float _e21 = netLOD();
    float ends_2 = (s_17.ends * _e21);
    float d_5 = (min(s_17.t, (1.0 - s_17.t)) * lenPx_2);
    float _e32 = view.ppu;
    float grain = (max((_e32 * 0.0011), 0.5) * 1.3);
    const float _e43 = netFoot(d_5, ends_2);
    l_4.halfWidth = (max(((0.5 * w_4) + _e43), grain) + 1.0);
    const float3 _e53 = netWhite(lerp(s_17.colP, s_17.colQ, s_17.t));
    float _e56 = view.lineGain;
    l_4.col = (_e53 * (((0.7 * _e56) * s_17.fade) * _e21));
    l_4.cover = (0.5 * _e21);
    l_4.shift = (s_17.normal * (((((((frac((h_2 * 13.7)) * 2.0) - 1.0) * 0.07) * lenPx_2) * 4.0) * s_17.t) * (1.0 - s_17.t)));
    float _e90 = l_4.halfWidth;
    l_4.aux = float4((s_17.side * _e90), lenPx_2, ((floor((ends_2 * 8.0)) + 0.02) + (0.96 * h_2)), w_4);
    BondLook _e101 = l_4;
    const BondLook bondlook_4 = _e101;
    return bondlook_4;
}

float bridgeHalfWidth(float ends_1, float neck, float lenPx)
{
    return ((neck > 0.0) ? (max(1.0, ((0.32 * ends_1) + 1.0)) + (0.03 * lenPx)) : 1.0);
}

BondLook bondVtxBridge(BondSeg s_18)
{
    BondLook l_5 = (BondLook)0;

    float _e4 = view.ppu;
    float lenPx_3 = (s_18.len * _e4);
    float neck_1 = (s_18.lod * (1.0 - smoothstep(2.8, 3.6, (lenPx_3 / max(s_18.ends, 0.5)))));
    const float _e20 = bridgeHalfWidth(s_18.ends, neck_1, lenPx_3);
    l_5.halfWidth = _e20;
    l_5.col = (lerp(s_18.colP, s_18.colQ, s_18.t) * (s_18.fade * s_18.lod));
    l_5.cover = 0.0;
    float _e35 = bondPair;
    float _e51 = view.lineGain;
    l_5.aux = float4(lenPx_3, s_18.ends, (neck_1 + (2.0 * floor((_e35 * 1023.0)))), ((0.3 * (0.35 + (0.65 * s_18.strength))) * _e51));
    BondLook _e54 = l_5;
    const BondLook bondlook_5 = _e54;
    return bondlook_5;
}

BondLook bondVtx(uint kind_1, BondSeg s_19)
{
    switch(kind_1) {
        case 2u: {
            const BondLook _e2 = bondVtxThread(s_19);
            const BondLook bondlook_6 = _e2;
            return bondlook_6;
        }
        case 3u: {
            const BondLook _e3 = bondVtxPad(s_19);
            const BondLook bondlook_7 = _e3;
            return bondlook_7;
        }
        case 4u: {
            const BondLook _e4 = bondVtxHypha(s_19);
            const BondLook bondlook_8 = _e4;
            return bondlook_8;
        }
        case 5u: {
            const BondLook _e5 = bondVtxStalk(s_19);
            const BondLook bondlook_9 = _e5;
            return bondlook_9;
        }
        case 6u: {
            const BondLook _e6 = bondVtxNet(s_19);
            const BondLook bondlook_10 = _e6;
            return bondlook_10;
        }
        default: {
            const BondLook _e7 = bondVtxBridge(s_19);
            const BondLook bondlook_11 = _e7;
            return bondlook_11;
        }
    }
}

BondEnds ConstructBondEnds(Particle arg0, Particle arg1, uint arg2, uint arg3, float arg4, float arg5, float2 arg6) {
    BondEnds ret = (BondEnds)0;
    ret.p = arg0;
    ret.q = arg1;
    ret.index = arg2;
    ret.n = arg3;
    ret.rp = arg4;
    ret.rq = arg5;
    ret.dq = arg6;
    return ret;
}

BondSeg ConstructBondSeg(float arg0, float arg1, float arg2, float arg3, float arg4, float arg5, float arg6, float arg7, float3 arg8, float3 arg9, float2 arg10, float2 arg11) {
    BondSeg ret = (BondSeg)0;
    ret.t = arg0;
    ret.side = arg1;
    ret.len = arg2;
    ret.rest = arg3;
    ret.lod = arg4;
    ret.ends = arg5;
    ret.strength = arg6;
    ret.fade = arg7;
    ret.colP = arg8;
    ret.colQ = arg9;
    ret.normal = arg10;
    ret.tangent = arg11;
    return ret;
}

VertexOutput_vsBridge vsBridge(uint vi : SV_VertexID, uint ii : SV_InstanceID)
{
    BO o = (BO)0;
    bool local = (bool)0;
    float2 at = (float2)0;
    float2 dq = (float2)0;
    float len = (float)0;
    bool local_1 = (bool)0;

    o.pos = float4(2.0, 2.0, 0.0, 1.0);
    const uint _e9 = livingAt(ii);
    if ((_e9 == NONE)) {
        BO _e12 = o;
        const BO bo = _e12;
        const VertexOutput_vsBridge bo_1 = { bo.col, bo.side, bo.cover, bo.across, bo.along, bo.kind, bo.aux, bo.flow, bo.pos };
        return bo_1;
    }
    uint4 it_4 = asuint(intent.Load4(_e9*16));
    bool second = (vi >= 15u);
    uint n_2 = (second ? it_4.w : it_4.z);
    if ((n_2 == NONE)) {
        BO _e23 = o;
        const BO bo_2 = _e23;
        const VertexOutput_vsBridge bo_2_ = { bo_2.col, bo_2.side, bo_2.cover, bo_2.across, bo_2.along, bo_2.kind, bo_2.aux, bo_2.flow, bo_2.pos };
        return bo_2_;
    }
    Particle p_21 = ConstructParticle(asfloat(parts.Load2(_e9*40+0)), asfloat(parts.Load2(_e9*40+8)), asuint(parts.Load(_e9*40+16)), asfloat(parts.Load(_e9*40+20)), asfloat(parts.Load(_e9*40+24)), asuint(parts.Load(_e9*40+28)), asuint(parts.Load(_e9*40+32)), asuint(parts.Load(_e9*40+36)));
    Particle q_14 = ConstructParticle(asfloat(parts.Load2(n_2*40+0)), asfloat(parts.Load2(n_2*40+8)), asuint(parts.Load(n_2*40+16)), asfloat(parts.Load(n_2*40+20)), asfloat(parts.Load(n_2*40+24)), asuint(parts.Load(n_2*40+28)), asuint(parts.Load(n_2*40+32)), asuint(parts.Load(n_2*40+36)));
    if (!((p_21.kind < FIRST_LIFE))) {
        local = (q_14.kind < FIRST_LIFE);
    } else {
        local = true;
    }
    bool _e40 = local;
    if (_e40) {
        BO _e41 = o;
        const BO bo_3 = _e41;
        const VertexOutput_vsBridge bo_3_ = { bo_3.col, bo_3.side, bo_3.cover, bo_3.across, bo_3.along, bo_3.kind, bo_3.aux, bo_3.flow, bo_3.pos };
        return bo_3_;
    }
    const float2 _e42 = drawnPos(p_21);
    at = _e42;
    const float2 _e44 = drawnPos(q_14);
    float2 _e45 = at;
    const float2 _e47 = wrapd((_e44 - _e45));
    dq = _e47;
    float2 _e49 = dq;
    len = length(_e49);
    float _e52 = len;
    if ((_e52 < 1e-5)) {
        BO _e55 = o;
        const BO bo_4 = _e55;
        const VertexOutput_vsBridge bo_4_ = { bo_4.col, bo_4.side, bo_4.cover, bo_4.across, bo_4.along, bo_4.kind, bo_4.aux, bo_4.flow, bo_4.pos };
        return bo_4_;
    }
    float2 _e58 = view.res;
    float _e61 = len;
    float _e66 = view.ppu;
    float2 margin = ((_e58 * 0.5) + (((_e61 + 0.1) * _e66)).xx);
    float2 _e70 = at;
    float2 _e73 = view.cam;
    const float2 _e75 = wrapd((_e70 - _e73));
    float _e78 = view.ppu;
    if (any((abs((_e75 * _e78)) > margin))) {
        BO _e83 = o;
        const BO bo_5 = _e83;
        const VertexOutput_vsBridge bo_5_ = { bo_5.col, bo_5.side, bo_5.cover, bo_5.across, bo_5.along, bo_5.kind, bo_5.aux, bo_5.flow, bo_5.pos };
        return bo_5_;
    }
    const uint _e84 = bondKind(p_21, q_14);
    if (!((_e84 == BOND_WALL))) {
        local_1 = (_e84 == BOND_JELLY);
    } else {
        local_1 = true;
    }
    bool _e93 = local_1;
    if (_e93) {
        BO _e94 = o;
        const BO bo_6 = _e94;
        const VertexOutput_vsBridge bo_6_ = { bo_6.col, bo_6.side, bo_6.cover, bo_6.across, bo_6.along, bo_6.kind, bo_6.aux, bo_6.flow, bo_6.pos };
        return bo_6_;
    }
    float _e95 = len;
    float _e98 = view.linkR;
    float strength = clamp((1.0 - (_e95 / _e98)), 0.0, 1.0);
    Genome g_15 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_21.kind*224+0+0)), asuint(genomes.Load4(p_21.kind*224+0+16)), asuint(genomes.Load4(p_21.kind*224+0+32))), asuint(genomes.Load4(p_21.kind*224+48)), asfloat(genomes.Load(p_21.kind*224+64)), asfloat(genomes.Load(p_21.kind*224+68)), asfloat(genomes.Load(p_21.kind*224+72)), asfloat(genomes.Load(p_21.kind*224+76)), asfloat(genomes.Load(p_21.kind*224+80)), asfloat(genomes.Load(p_21.kind*224+84)), asfloat(genomes.Load(p_21.kind*224+88)), asfloat(genomes.Load(p_21.kind*224+92)), asfloat(genomes.Load(p_21.kind*224+96)), asfloat(genomes.Load(p_21.kind*224+100)), asfloat(genomes.Load(p_21.kind*224+104)), asfloat(genomes.Load(p_21.kind*224+108)), asfloat(genomes.Load(p_21.kind*224+112)), asfloat(genomes.Load(p_21.kind*224+116)), asfloat(genomes.Load(p_21.kind*224+120)), asfloat(genomes.Load(p_21.kind*224+124)), asfloat(genomes.Load(p_21.kind*224+128)), asfloat(genomes.Load(p_21.kind*224+132)), asfloat(genomes.Load(p_21.kind*224+136)), asfloat(genomes.Load(p_21.kind*224+140)), asfloat(genomes.Load(p_21.kind*224+144)), asfloat(genomes.Load(p_21.kind*224+148)), asfloat(genomes.Load(p_21.kind*224+152)), asuint(genomes.Load(p_21.kind*224+156)), asuint(genomes.Load(p_21.kind*224+160)), asuint(genomes.Load(p_21.kind*224+164)), asfloat(genomes.Load(p_21.kind*224+168)), asuint(genomes.Load(p_21.kind*224+172)), asfloat(genomes.Load(p_21.kind*224+176)), asfloat(genomes.Load(p_21.kind*224+180)), asfloat(genomes.Load(p_21.kind*224+184)), asfloat(genomes.Load(p_21.kind*224+188)), asfloat(genomes.Load4(p_21.kind*224+192)), asfloat(genomes.Load4(p_21.kind*224+208)));
    Genome h_3 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(q_14.kind*224+0+0)), asuint(genomes.Load4(q_14.kind*224+0+16)), asuint(genomes.Load4(q_14.kind*224+0+32))), asuint(genomes.Load4(q_14.kind*224+48)), asfloat(genomes.Load(q_14.kind*224+64)), asfloat(genomes.Load(q_14.kind*224+68)), asfloat(genomes.Load(q_14.kind*224+72)), asfloat(genomes.Load(q_14.kind*224+76)), asfloat(genomes.Load(q_14.kind*224+80)), asfloat(genomes.Load(q_14.kind*224+84)), asfloat(genomes.Load(q_14.kind*224+88)), asfloat(genomes.Load(q_14.kind*224+92)), asfloat(genomes.Load(q_14.kind*224+96)), asfloat(genomes.Load(q_14.kind*224+100)), asfloat(genomes.Load(q_14.kind*224+104)), asfloat(genomes.Load(q_14.kind*224+108)), asfloat(genomes.Load(q_14.kind*224+112)), asfloat(genomes.Load(q_14.kind*224+116)), asfloat(genomes.Load(q_14.kind*224+120)), asfloat(genomes.Load(q_14.kind*224+124)), asfloat(genomes.Load(q_14.kind*224+128)), asfloat(genomes.Load(q_14.kind*224+132)), asfloat(genomes.Load(q_14.kind*224+136)), asfloat(genomes.Load(q_14.kind*224+140)), asfloat(genomes.Load(q_14.kind*224+144)), asfloat(genomes.Load(q_14.kind*224+148)), asfloat(genomes.Load(q_14.kind*224+152)), asuint(genomes.Load(q_14.kind*224+156)), asuint(genomes.Load(q_14.kind*224+160)), asuint(genomes.Load(q_14.kind*224+164)), asfloat(genomes.Load(q_14.kind*224+168)), asuint(genomes.Load(q_14.kind*224+172)), asfloat(genomes.Load(q_14.kind*224+176)), asfloat(genomes.Load(q_14.kind*224+180)), asfloat(genomes.Load(q_14.kind*224+184)), asfloat(genomes.Load(q_14.kind*224+188)), asfloat(genomes.Load4(q_14.kind*224+192)), asfloat(genomes.Load4(q_14.kind*224+208)));
    const float _e113 = cellRadius(p_21, g_15, _e9);
    const float _e114 = cellRadius(q_14, h_3, n_2);
    float2 _e115 = dq;
    const float4 _e117 = bondAnchor(_e84, ConstructBondEnds(p_21, q_14, _e9, n_2, _e113, _e114, _e115));
    float2 _e118 = at;
    at = (_e118 + _e117.xy);
    float2 _e121 = dq;
    dq = (_e121 + (_e117.zw - _e117.xy));
    float2 _e126 = dq;
    len = max(length(_e126), 1e-5);
    float2 _e130 = at;
    float2 _e133 = view.cam;
    const float2 _e135 = wrapd((_e130 - _e133));
    uint v_11 = (second ? ((vi == 15u) ? 0u : (vi - 16u)) : min(vi, 13u));
    float t_4 = (float(naga_div(v_11, 2u)) / 6.0);
    float side_2 = ((float((v_11 & 1u)) * 2.0) - 1.0);
    float _e159 = view.pointSize;
    const float _e160 = bondLOD(_e159);
    float _e163 = view.linkR;
    float rest = (_e163 * 0.55);
    float2 _e166 = dq;
    float _e167 = len;
    float _e169 = len;
    float2 straight_1 = (_e166 * (min(_e167, rest) / (_e169 * 3.0)));
    float bend_2 = ((_e84 == BOND_THREAD) ? 0.0 : _e160);
    float2 _e178 = dq;
    const float2 _e180 = bodyTangent(_e9, n_2, _e178, true);
    float2 c1_ = lerp(straight_1, _e180, bend_2);
    float2 _e182 = dq;
    const float2 _e184 = bodyTangent(n_2, _e9, _e182, false);
    float2 t1_ = lerp(straight_1, _e184, bend_2);
    float2 _e186 = dq;
    float2 c2_ = (_e186 - t1_);
    float u_7 = (1.0 - t_4);
    float2 _e203 = dq;
    float2 center_1 = ((((((3.0 * u_7) * u_7) * t_4) * c1_) + ((((3.0 * u_7) * t_4) * t_4) * c2_)) + (((t_4 * t_4) * t_4) * _e203));
    float2 _e219 = dq;
    float2 tangent_1 = (((((3.0 * u_7) * u_7) * c1_) + (((6.0 * u_7) * t_4) * (c2_ - c1_))) + (((3.0 * t_4) * t_4) * (_e219 - c2_)));
    float2 normal = (float2(-(tangent_1.y), tangent_1.x) / (max(length(tangent_1), 1e-5)).xx);
    float _e232 = len;
    float _e236 = view.mute;
    const bool _e237 = focusPass(p_21, _e9);
    uint _e240 = p_21.col;
    uint _e243 = q_14.col;
    BondSeg s_22 = ConstructBondSeg(t_4, side_2, _e232, rest, _e160, min(_e113, _e114), strength, (_e237 ? 1.0 : _e236), (float4(_e240 & 0xFF, _e240 >> 8 & 0xFF, _e240 >> 16 & 0xFF, _e240 >> 24) / 255.0).xyz, (float4(_e243 & 0xFF, _e243 >> 8 & 0xFF, _e243 >> 16 & 0xFF, _e243 >> 24) / 255.0).xyz, normal, tangent_1);
    const BondLook _e247 = bondVtx(_e84, s_22);
    float _e252 = view.ppu;
    const float4 _e260 = toClip(((((_e135 + center_1) * _e252) + ((normal * side_2) * _e247.halfWidth)) + _e247.shift));
    o.pos = _e260;
    o.col = _e247.col;
    o.cover = _e247.cover;
    o.side = side_2;
    o.across = normal;
    float _e268 = len;
    o.along = float2(t_4, (t_4 * _e268));
    o.kind = _e84;
    o.aux = _e247.aux;
    float fedA = clamp((p_21.energy / max(g_15.reproE, 0.01)), 0.0, 1.2);
    float fedB = clamp((q_14.energy / max(h_3.reproE, 0.01)), 0.0, 1.2);
    const float _e308 = renderHash((p_21.id ^ (q_14.id * 2654435761u)));
    o.flow = float3(clamp(((fedA - fedB) * 1.35), -1.0, 1.0), clamp((0.5 * (fedA + fedB)), 0.0, 1.0), _e308);
    BO _e310 = o;
    const BO bo_7 = _e310;
    const VertexOutput_vsBridge bo_7_ = { bo_7.col, bo_7.side, bo_7.cover, bo_7.across, bo_7.along, bo_7.kind, bo_7.aux, bo_7.flow, bo_7.pos };
    return bo_7_;
}
