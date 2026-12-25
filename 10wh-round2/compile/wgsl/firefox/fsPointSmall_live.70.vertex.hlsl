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

struct SmallPO {
    float4 pos : SV_Position;
    float2 uv : LOC0;
    float3 col : LOC1;
    nointerpolation uint shape : LOC2;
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
static const uint LOOK_BORN = 4096u;
static const uint LOOK_NOVEL = 2097152u;
static const uint QUAD_HEAD = 56u;
static const uint CRUMB_REEF = 16u;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer parts : register(t1);
ByteAddressBuffer genomes : register(t2);
ByteAddressBuffer intent : register(t3);
ByteAddressBuffer focus : register(t5);
ByteAddressBuffer sway : register(t9);
ByteAddressBuffer heatField : register(t11);
ByteAddressBuffer segs : register(t12);
ByteAddressBuffer quadR : register(t16);

struct VertexOutput_vsPointFar {
    float2 uv : LOC0;
    float3 col_2 : LOC1;
    nointerpolation uint shape_1 : LOC2;
    float4 pos_1 : SV_Position;
};

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
}

uint pcgHash(uint v)
{
    uint s_1 = ((v * 747796405u) + 2891336453u);
    uint w_1 = (((s_1 >> ((s_1 >> 28u) + 4u)) ^ s_1) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
}

float renderHash(uint id)
{
    const uint _e1 = pcgHash(id);
    return (float(_e1) / 4294967300.0);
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

Thermal thermalState(Genome g_1, float t_1, float specBonus, float torporAt, float flat, float warm)
{
    float x = ((t_1 - g_1.topt) / max(g_1.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_1.tol - 2.0) / 13.0), 0.0, 1.0))));
    float y = ((x > 0.0) ? (max((x - flat), 0.0) / warm) : min((x + flat), 0.0));
    bool torpid = (x < -(torporAt));
    const Thermal thermal = ConstructThermal((torpid ? 0.0 : (peak * exp((-(y) * y)))), smoothstep(0.3, 0.9, abs(x)), x, torpid);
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
    float t_5 = (clamp((age / dur), 0.0, 1.0) - 1.0);
    return ((1.0 + (((2.0 * t_5) * t_5) * t_5)) + (t_5 * t_5));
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
    bool local_2 = (bool)0;
    float gap = 0.0;

    float dist = length(dLive);
    float reach = ((4.2 * (myR + partR)) + 0.15);
    if (!((dist < 0.0001))) {
        local_2 = (dist > reach);
    } else {
        local_2 = true;
    }
    bool _e18 = local_2;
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
    uint a_4 = naga_mod(id_3, n_1);
    uint b_2 = naga_mod((((id_3 ^ (id_3 >> 16u)) * 73244475u) ^ 2654435769u), n_1);
    return ((b_2 == a_4) ? naga_mod((a_4 + 1u), n_1) : b_2);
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
    uint n_2 = ((NagaBufferLength(sway) - 0) / 120);
    Sway st_8 = ConstructSway(asuint(sway.Load(naga_mod(id_4, n_2)*120+0)), asuint(sway.Load(naga_mod(id_4, n_2)*120+4)), asuint(sway.Load(naga_mod(id_4, n_2)*120+8)), asfloat(sway.Load(naga_mod(id_4, n_2)*120+12)), asuint(sway.Load(naga_mod(id_4, n_2)*120+16)), asuint(sway.Load(naga_mod(id_4, n_2)*120+20)), asuint(sway.Load(naga_mod(id_4, n_2)*120+24)), asfloat(sway.Load(naga_mod(id_4, n_2)*120+28)), asuint(sway.Load(naga_mod(id_4, n_2)*120+32)), asfloat(sway.Load(naga_mod(id_4, n_2)*120+36)), asuint(sway.Load(naga_mod(id_4, n_2)*120+40)), asuint(sway.Load(naga_mod(id_4, n_2)*120+44)), asuint(sway.Load(naga_mod(id_4, n_2)*120+48)), asuint(sway.Load(naga_mod(id_4, n_2)*120+52)), asfloat(sway.Load2(naga_mod(id_4, n_2)*120+56)), asuint(sway.Load(naga_mod(id_4, n_2)*120+64)), asuint(sway.Load(naga_mod(id_4, n_2)*120+68)), asuint(sway.Load(naga_mod(id_4, n_2)*120+72)), asuint(sway.Load(naga_mod(id_4, n_2)*120+76)), asuint(sway.Load(naga_mod(id_4, n_2)*120+80)), asuint(sway.Load(naga_mod(id_4, n_2)*120+84)), asuint(sway.Load(naga_mod(id_4, n_2)*120+88)), asuint(sway.Load(naga_mod(id_4, n_2)*120+92)), asuint(sway.Load(naga_mod(id_4, n_2)*120+96)), asuint(sway.Load(naga_mod(id_4, n_2)*120+100)), asfloat(sway.Load2(naga_mod(id_4, n_2)*120+104)), asuint(sway.Load(naga_mod(id_4, n_2)*120+112)));
    if ((st_8.id == id_4)) {
        const Sway sway_1 = st_8;
        return sway_1;
    }
    const uint _e10 = swaySlot2_(id_4, n_2);
    Sway _e12 = ConstructSway(asuint(sway.Load(_e10*120+0)), asuint(sway.Load(_e10*120+4)), asuint(sway.Load(_e10*120+8)), asfloat(sway.Load(_e10*120+12)), asuint(sway.Load(_e10*120+16)), asuint(sway.Load(_e10*120+20)), asuint(sway.Load(_e10*120+24)), asfloat(sway.Load(_e10*120+28)), asuint(sway.Load(_e10*120+32)), asfloat(sway.Load(_e10*120+36)), asuint(sway.Load(_e10*120+40)), asuint(sway.Load(_e10*120+44)), asuint(sway.Load(_e10*120+48)), asuint(sway.Load(_e10*120+52)), asfloat(sway.Load2(_e10*120+56)), asuint(sway.Load(_e10*120+64)), asuint(sway.Load(_e10*120+68)), asuint(sway.Load(_e10*120+72)), asuint(sway.Load(_e10*120+76)), asuint(sway.Load(_e10*120+80)), asuint(sway.Load(_e10*120+84)), asuint(sway.Load(_e10*120+88)), asuint(sway.Load(_e10*120+92)), asuint(sway.Load(_e10*120+96)), asuint(sway.Load(_e10*120+100)), asfloat(sway.Load2(_e10*120+104)), asuint(sway.Load(_e10*120+112)));
    const Sway sway_2 = _e12;
    return sway_2;
}

bool swayFresh(Sway st, uint id_5)
{
    bool local_3 = (bool)0;

    if ((st.id == id_5)) {
        float _e8 = view.time;
        local_3 = ((abs((frac((((_e8 - st.time) / 4096.0) + 0.5)) - 0.5)) * 4096.0) <= 0.2);
    } else {
        local_3 = false;
    }
    bool _e24 = local_3;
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
    int2 g_2 = naga_f2i32(_e4);
    float2 u_3 = (p_1 - (0.5).xx);
    int2 i = naga_f2i32(floor(u_3));
    float2 t_6 = (u_3 - floor(u_3));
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
    return lerp(lerp(_e47, _e52, t_6.x), lerp(_e59, _e64, t_6.x), t_6.y);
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

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint cullIndex(uint ii)
{
    uint lo = 1u;
    uint hi = (uint)0;

    uint _e6 = asuint(segs.Load(0+0));
    hi = (_e6 + 1u);
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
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
            if ((_e23 <= ii)) {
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
    return ((_e29 + ii) - _e35);
}

uint pointAt(uint ii_1)
{
    float _e3 = view.splat;
    if ((_e3 < 0.0)) {
        uint _e10 = asuint(quadR.Load((QUAD_HEAD + ii_1)*4));
        return _e10;
    }
    float _e13 = view.splat;
    if ((_e13 != 0.0)) {
        uint _e20 = asuint(quadR.Load((8u + ii_1)*4));
        return _e20;
    }
    uint _e23 = view.culled;
    if ((_e23 == 1u)) {
        const uint _e26 = cullIndex(ii_1);
        return _e26;
    }
    return ii_1;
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
    bool local_4 = (bool)0;

    uint _e4 = view.focusOn;
    if ((_e4 == 0u)) {
        return true;
    }
    uint k_4 = p_4.kind;
    const bool _e9 = kindOn(k_4);
    if (!(_e9)) {
        return false;
    }
    if ((k_4 < FIRST_LIFE)) {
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
    Genome g_3 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(k_4*224+0+0)), asuint(genomes.Load4(k_4*224+0+16)), asuint(genomes.Load4(k_4*224+0+32))), asuint(genomes.Load4(k_4*224+48)), asfloat(genomes.Load(k_4*224+64)), asfloat(genomes.Load(k_4*224+68)), asfloat(genomes.Load(k_4*224+72)), asfloat(genomes.Load(k_4*224+76)), asfloat(genomes.Load(k_4*224+80)), asfloat(genomes.Load(k_4*224+84)), asfloat(genomes.Load(k_4*224+88)), asfloat(genomes.Load(k_4*224+92)), asfloat(genomes.Load(k_4*224+96)), asfloat(genomes.Load(k_4*224+100)), asfloat(genomes.Load(k_4*224+104)), asfloat(genomes.Load(k_4*224+108)), asfloat(genomes.Load(k_4*224+112)), asfloat(genomes.Load(k_4*224+116)), asfloat(genomes.Load(k_4*224+120)), asfloat(genomes.Load(k_4*224+124)), asfloat(genomes.Load(k_4*224+128)), asfloat(genomes.Load(k_4*224+132)), asfloat(genomes.Load(k_4*224+136)), asfloat(genomes.Load(k_4*224+140)), asfloat(genomes.Load(k_4*224+144)), asfloat(genomes.Load(k_4*224+148)), asfloat(genomes.Load(k_4*224+152)), asuint(genomes.Load(k_4*224+156)), asuint(genomes.Load(k_4*224+160)), asuint(genomes.Load(k_4*224+164)), asfloat(genomes.Load(k_4*224+168)), asuint(genomes.Load(k_4*224+172)), asfloat(genomes.Load(k_4*224+176)), asfloat(genomes.Load(k_4*224+180)), asfloat(genomes.Load(k_4*224+184)), asfloat(genomes.Load(k_4*224+188)), asfloat(genomes.Load4(k_4*224+192)), asfloat(genomes.Load4(k_4*224+208)));
    float e = (p_4.energy / g_3.reproE);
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
        const float _e62 = thermoOf(g_3);
        if ((it_1.w != NONE)) {
            local_4 = (it_1.w != it_1.z);
        } else {
            local_4 = false;
        }
        bool _e78 = local_4;
        float warmth = (_e61 + ((4.0 * _e62) * (1.0 + (0.5 * (float((it_1.z != NONE)) + float(_e78))))));
        const Thermal _e91 = thermalState(g_3, warmth, 0.25, 1.25, 0.5, 0.6);
        uint _e98 = view.stateMode;
        return ((_e98 == 5u) ? _e91.torpid : (_e91.x > 0.3));
    }
    return (p_4.age > (0.8 * g_3.lifespan));
}

bool isMember(uint id_6)
{
    uint lo_1 = 0u;
    uint hi_1 = (uint)0;
    uint it = 0u;

    uint _e5 = view.memberN;
    hi_1 = _e5;
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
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
            uint _e12 = lo_1;
            uint _e13 = hi_1;
            if ((_e12 >= _e13)) {
                break;
            }
            uint _e15 = lo_1;
            uint _e16 = hi_1;
            uint mid_1 = naga_div((_e15 + _e16), 2u);
            uint v_1 = asuint(focus.Load((32u + mid_1)*4));
            if ((v_1 == id_6)) {
                return true;
            }
            if ((v_1 < id_6)) {
                lo_1 = (mid_1 + 1u);
            } else {
                hi_1 = mid_1;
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

Sway swayOf(Particle p_5)
{
    bool local_5 = (bool)0;
    Sway none = (Sway)0;

    const Sway _e2 = swayAt(p_5.id);
    if (!((_e2.id != p_5.id))) {
        float _e11 = view.time;
        local_5 = ((abs((frac((((_e11 - _e2.time) / 4096.0) + 0.5)) - 0.5)) * 4096.0) > 0.2);
    } else {
        local_5 = true;
    }
    bool _e27 = local_5;
    if (_e27) {
        none.id = ~(p_5.id);
        Sway _e32 = none;
        const Sway sway_3 = _e32;
        return sway_3;
    }
    const Sway sway_4 = _e2;
    return sway_4;
}

float packRoom(float pack, float size)
{
    bool local_6 = (bool)0;

    float _e4 = view.pointSize;
    const float _e6 = detailLOD((_e4 * size));
    if (!((_e6 <= 0.0))) {
        local_6 = !((pack > 0.01));
    } else {
        local_6 = true;
    }
    bool _e16 = local_6;
    if (_e16) {
        return 1.0;
    }
    float _e20 = view.linkR;
    float room = ((0.75 * _e20) * sqrt((0.6046 / pack)));
    return lerp(1.0, min(1.0, (room / (0.085 * size))), _e6);
}

float packFitWith(Particle p_6, uint index_1, float size_1, Sway st_1, bool hasSt)
{
    float _e7 = view.pointSize;
    const float _e9 = detailLOD((_e7 * size_1));
    if ((_e9 <= 0.0)) {
        return 1.0;
    }
    if (hasSt) {
        const float _e14 = packRoom(st_1.pack, size_1);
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

Anim animOfWith(Particle p_7, float reproE, Sway st_2, bool hasSt_1)
{
    Anim a = (Anim)0;
    bool local_7 = (bool)0;

    a = ConstructAnim(1.0, float(((p_7.info & 15u) == CYST)), (p_7.energy / max(reproE, 0.01)), 0.0, 0.0, 0.0, 99.0, 0.0, false, false);
    if (!(hasSt_1)) {
        Anim _e25 = a;
        const Anim anim = _e25;
        return anim;
    }
    a.seen = true;
    const float _e29 = birthDur(p_7.id);
    if (((st_2.look & LOOK_BORN) != 0u)) {
        local_7 = (p_7.age < _e29);
    } else {
        local_7 = false;
    }
    bool _e41 = local_7;
    a.born = _e41;
    bool _e43 = a.born;
    if (_e43) {
        const float _e46 = budGrowth(p_7.age, _e29);
        a.grow = _e46;
    }
    uint _e47 = st_2.sleep;
    float2 sl = float2(f16tof32(_e47), f16tof32((_e47) >> 16));
    a.sleep = sl.x;
    uint _e52 = st_2.fed;
    a.fed = float2(f16tof32(_e52), f16tof32((_e52) >> 16)).x;
    uint _e55 = st_2.ev;
    float2 ev = float2(f16tof32(_e55), f16tof32((_e55) >> 16));
    a.mark = sl.y;
    a.markAt = ((float(((st_2.look >> 13u) & 255u)) / 256.0) * 6.2831855);
    const float _e71 = cellTempo(p_7.id);
    float gulpT = (0.4 * _e71);
    a.gulp = ((ev.y < gulpT) ? sin(((3.1415927 * ev.y) / gulpT)) : 0.0);
    a.ate = ev.y;
    if (((st_2.look & LOOK_NOVEL) != 0u)) {
        a.novel = max(0.0, (1.0 - (p_7.age / 2.5)));
    }
    Anim _e99 = a;
    const Anim anim_1 = _e99;
    return anim_1;
}

float animScale(Anim a_1)
{
    return (lerp(0.3, 1.0, a_1.grow) * (1.0 + (0.1 * a_1.gulp)));
}

float2 actLungeOffset(Particle p_8, Sway st_3)
{
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;

    uint mode_2 = (st_3.actInfo & 15u);
    if ((mode_2 == 0u)) {
        return (0.0).xx;
    }
    uint _e9 = st_3.actTime;
    float2 aT = float2(f16tof32(_e9), f16tof32((_e9) >> 16));
    if ((p_8.kind >= FIRST_LIFE)) {
        if (!((mode_2 > 4u))) {
            local_8 = (aT.y <= 0.01);
        } else {
            local_8 = true;
        }
        bool _e23 = local_8;
        if (!(_e23)) {
            local_9 = (aT.x >= aT.y);
        } else {
            local_9 = true;
        }
        bool _e31 = local_9;
        if (_e31) {
            return (0.0).xx;
        }
        Genome g_4 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_8.kind*224+0+0)), asuint(genomes.Load4(p_8.kind*224+0+16)), asuint(genomes.Load4(p_8.kind*224+0+32))), asuint(genomes.Load4(p_8.kind*224+48)), asfloat(genomes.Load(p_8.kind*224+64)), asfloat(genomes.Load(p_8.kind*224+68)), asfloat(genomes.Load(p_8.kind*224+72)), asfloat(genomes.Load(p_8.kind*224+76)), asfloat(genomes.Load(p_8.kind*224+80)), asfloat(genomes.Load(p_8.kind*224+84)), asfloat(genomes.Load(p_8.kind*224+88)), asfloat(genomes.Load(p_8.kind*224+92)), asfloat(genomes.Load(p_8.kind*224+96)), asfloat(genomes.Load(p_8.kind*224+100)), asfloat(genomes.Load(p_8.kind*224+104)), asfloat(genomes.Load(p_8.kind*224+108)), asfloat(genomes.Load(p_8.kind*224+112)), asfloat(genomes.Load(p_8.kind*224+116)), asfloat(genomes.Load(p_8.kind*224+120)), asfloat(genomes.Load(p_8.kind*224+124)), asfloat(genomes.Load(p_8.kind*224+128)), asfloat(genomes.Load(p_8.kind*224+132)), asfloat(genomes.Load(p_8.kind*224+136)), asfloat(genomes.Load(p_8.kind*224+140)), asfloat(genomes.Load(p_8.kind*224+144)), asfloat(genomes.Load(p_8.kind*224+148)), asfloat(genomes.Load(p_8.kind*224+152)), asuint(genomes.Load(p_8.kind*224+156)), asuint(genomes.Load(p_8.kind*224+160)), asuint(genomes.Load(p_8.kind*224+164)), asfloat(genomes.Load(p_8.kind*224+168)), asuint(genomes.Load(p_8.kind*224+172)), asfloat(genomes.Load(p_8.kind*224+176)), asfloat(genomes.Load(p_8.kind*224+180)), asfloat(genomes.Load(p_8.kind*224+184)), asfloat(genomes.Load(p_8.kind*224+188)), asfloat(genomes.Load4(p_8.kind*224+192)), asfloat(genomes.Load4(p_8.kind*224+208)));
        const uint _e42 = roleOf(p_8.info);
        float myR_1 = ((0.085 * g_4.size) * (1.0 - (0.12 * float(_e42))));
        float partR_1 = ((float(((st_3.actInfo >> 12u) & 255u)) / 255.0) * 0.4);
        const float2 _e68 = wrapd((st_3.actTarget - p_8.pos));
        const float2 _e69 = actLungeStep(mode_2, clamp((aT.x / aT.y), 0.0, 1.0), _e68, myR_1, partR_1);
        return _e69;
    }
    if ((p_8.kind == HUSK)) {
        if (!((mode_2 == 5u))) {
            local_11 = (mode_2 == 7u);
        } else {
            local_11 = true;
        }
        bool _e83 = local_11;
        local_10 = _e83;
    } else {
        local_10 = false;
    }
    bool _e85 = local_10;
    if (_e85) {
        const float _e92 = cellTempo(p_8.id);
        float dur_1 = (((mode_2 == 5u) ? 0.9 : 1.152) * _e92);
        float u_4 = clamp((p_8.age / dur_1), 0.0, 1.0);
        const float2 _e102 = wrapd((st_3.actTarget - p_8.pos));
        float dist_1 = length(_e102);
        if (!((dist_1 < 0.0001))) {
            local_12 = (dist_1 > 0.75);
        } else {
            local_12 = true;
        }
        bool _e112 = local_12;
        if (_e112) {
            return (0.0).xx;
        }
        float reachK = (1.0 - smoothstep(0.6, 0.75, dist_1));
        if ((mode_2 == 5u)) {
            float s_2 = smoothstep(0.05, 0.68, u_4);
            return (_e102 * ((((s_2 * s_2) * (3.0 - (2.0 * s_2))) * 0.92) * reachK));
        }
        return (_e102 * ((0.2 * smoothstep(0.0, 0.62, u_4)) * reachK));
    }
    return (0.0).xx;
}

float2 deathOffset(Particle p_9, Sway st_4)
{
    float2 off = (float2)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;

    float ease = (1.0 - smoothstep(0.0, 0.35, p_9.age));
    if ((ease <= 0.0)) {
        return (0.0).xx;
    }
    uint _e12 = st_4.visOff;
    off = float2(f16tof32(_e12), f16tof32((_e12) >> 16));
    uint m = (st_4.actInfo & 15u);
    uint _e18 = st_4.actTime;
    float2 aT_1 = float2(f16tof32(_e18), f16tof32((_e18) >> 16));
    uint k_5 = (st_4.look & 1023u);
    if ((m >= 1u)) {
        local_13 = (m <= 4u);
    } else {
        local_13 = false;
    }
    bool _e30 = local_13;
    if (_e30) {
        local_14 = (aT_1.y > 0.01);
    } else {
        local_14 = false;
    }
    bool _e37 = local_14;
    if (_e37) {
        local_15 = (aT_1.x < aT_1.y);
    } else {
        local_15 = false;
    }
    bool _e44 = local_15;
    if (_e44) {
        float _e48 = asfloat(genomes.Load(124+k_5*224));
        float myR_2 = ((0.085 * _e48) * (1.0 - (0.12 * float(((st_4.look >> 10u) & 3u)))));
        float2 _e62 = off;
        const float2 _e72 = wrapd((st_4.actTarget - p_9.pos));
        const float2 _e83 = actLungeStep(m, clamp((aT_1.x / aT_1.y), 0.0, 1.0), _e72, myR_2, ((float(((st_4.actInfo >> 12u) & 255u)) / 255.0) * 0.4));
        off = (_e62 + _e83);
    }
    if (((st_4.look & LOOK_BORN) != 0u)) {
        float2 _e90 = off;
        uint _e91 = st_4.shift;
        off = (_e90 + float2(f16tof32(_e91), f16tof32((_e91) >> 16)));
    }
    float2 _e94 = off;
    return (_e94 * ease);
}

float2 drawnPosWith(Particle p_10, Sway st_5, bool hasSt_2)
{
    float2 pos = (float2)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;
    bool local_22 = (bool)0;
    bool local_23 = (bool)0;

    if ((p_10.kind >= FIRST_LIFE)) {
        if (hasSt_2) {
            uint _e7 = st_5.visOff;
            const float2 _e10 = actLungeOffset(p_10, st_5);
            pos = ((p_10.pos + float2(f16tof32(_e7), f16tof32((_e7) >> 16))) + _e10);
            const float _e14 = birthDur(p_10.id);
            if (((p_10.info & 15u) == 9u)) {
                local_16 = (p_10.age < _e14);
            } else {
                local_16 = false;
            }
            bool _e25 = local_16;
            if (_e25) {
                local_17 = ((st_5.look & LOOK_BORN) != 0u);
            } else {
                local_17 = false;
            }
            bool _e34 = local_17;
            if (_e34) {
                float2 _e35 = pos;
                uint _e36 = st_5.shift;
                pos = (_e35 + (float2(f16tof32(_e36), f16tof32((_e36) >> 16)) * (1.0 - smoothstep(0.85, 1.0, (p_10.age / _e14)))));
            }
            float2 _e47 = pos;
            return _e47;
        }
    } else {
        if ((p_10.kind == HUSK)) {
            local_18 = (p_10.age < 2.56);
        } else {
            local_18 = false;
        }
        bool _e57 = local_18;
        if (_e57) {
            local_19 = ((p_10.info & 15u) != 11u);
        } else {
            local_19 = false;
        }
        bool _e66 = local_19;
        if (_e66) {
            if ((st_5.id == p_10.id)) {
                local_20 = ((st_5.look & 1023u) >= FIRST_LIFE);
            } else {
                local_20 = false;
            }
            bool _e78 = local_20;
            if (_e78) {
                const float2 _e80 = deathOffset(p_10, st_5);
                const float2 _e82 = actLungeOffset(p_10, st_5);
                return ((p_10.pos + _e80) + _e82);
            }
        } else {
            if ((p_10.kind == SILT)) {
                local_21 = ((p_10.info & 15u) == 3u);
            } else {
                local_21 = false;
            }
            bool _e95 = local_21;
            if (_e95) {
                local_22 = (p_10.age < 0.4);
            } else {
                local_22 = false;
            }
            bool _e102 = local_22;
            if (_e102) {
                if ((st_5.id == p_10.id)) {
                    local_23 = ((st_5.actInfo & 15u) == 8u);
                } else {
                    local_23 = false;
                }
                bool _e114 = local_23;
                if (_e114) {
                    const float2 _e118 = wrapd((st_5.actTarget - p_10.pos));
                    float dist_2 = length(_e118);
                    if ((dist_2 < 0.75)) {
                        return (p_10.pos + (_e118 * ((0.85 * smoothstep(0.0, 1.0, (p_10.age / 0.4))) * (1.0 - smoothstep(0.6, 0.75, dist_2)))));
                    }
                }
            }
        }
    }
    return p_10.pos;
}

float2 drawnPos(Particle p_11)
{
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;

    if ((p_11.kind >= FIRST_LIFE)) {
        const Sway _e4 = swayOf(p_11);
        const float2 _e8 = drawnPosWith(p_11, _e4, (_e4.id == p_11.id));
        return _e8;
    }
    if ((p_11.kind == HUSK)) {
        local_24 = (p_11.age < 2.56);
    } else {
        local_24 = false;
    }
    bool _e18 = local_24;
    if (_e18) {
        local_25 = ((p_11.info & 15u) != 11u);
    } else {
        local_25 = false;
    }
    bool _e27 = local_25;
    if (!(_e27)) {
        if ((p_11.kind == SILT)) {
            local_27 = ((p_11.info & 15u) == 3u);
        } else {
            local_27 = false;
        }
        bool _e42 = local_27;
        if (_e42) {
            local_28 = (p_11.age < 0.4);
        } else {
            local_28 = false;
        }
        bool _e49 = local_28;
        local_26 = _e49;
    } else {
        local_26 = true;
    }
    bool _e51 = local_26;
    if (_e51) {
        const Sway _e53 = swayAt(p_11.id);
        const float2 _e55 = drawnPosWith(p_11, _e53, false);
        return _e55;
    }
    return p_11.pos;
}

float2 eatenOf(Particle p_12)
{
    bool local_29 = (bool)0;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;
    float dd = (float)0;

    if (!((p_12.kind != SILT))) {
        local_29 = ((p_12.info & 15u) != 3u);
    } else {
        local_29 = true;
    }
    bool _e13 = local_29;
    if (!(_e13)) {
        local_30 = (p_12.age >= 0.4);
    } else {
        local_30 = true;
    }
    bool _e21 = local_30;
    if (_e21) {
        return float2(-1.0, 0.0);
    }
    const Sway _e26 = swayAt(p_12.id);
    if (!((_e26.id != p_12.id))) {
        local_31 = ((_e26.look & 1023u) < FIRST_LIFE);
    } else {
        local_31 = true;
    }
    bool _e39 = local_31;
    if (_e39) {
        return float2(-1.0, 0.0);
    }
    float _e45 = view.simRec;
    dd = (_e45 - _e26.simT);
    float _e49 = dd;
    float _e50 = dd;
    dd = (_e49 - (4096.0 * floor((_e50 / 4096.0))));
    float _e60 = dd;
    return float2((p_12.age / 0.4), max((_e60 - p_12.age), 0.0));
}

bool stoneGhost(Particle p_13)
{
    bool local_32 = (bool)0;
    bool local_33 = (bool)0;

    if ((p_13.kind == STONE)) {
        local_32 = ((p_13.info & 15u) == CALCIFIED);
    } else {
        local_32 = false;
    }
    bool _e12 = local_32;
    if (_e12) {
        local_33 = (p_13.age < 5.6);
    } else {
        local_33 = false;
    }
    bool _e19 = local_33;
    return _e19;
}

float calcShown(float a_2)
{
    float shown = -1.0;
    float last = -1.0;
    uint k_2 = 0u;
    bool local_34 = (bool)0;

    float _e5 = view.crumble[0].x;
    if ((_e5 < 0.0)) {
        return ((a_2 >= 1.6) ? (a_2 - 1.6) : -1.0);
    }
    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e53 = k_2;
            k_2 = (_e53 + 1u);
        }
        loop_init_2 = false;
        uint _e20 = k_2;
        if ((_e20 < 8u)) {
        } else {
            break;
        }
        {
            uint _e25 = k_2;
            float4 c = view.crumble[(_e25 >> 1u)];
            uint _e32 = k_2;
            float2 r = (((_e32 & 1u) == 1u) ? c.zw : c.xy);
            float _e39 = last;
            if (!((r.x < _e39))) {
                local_34 = ((a_2 - r.x) < 1.6);
            } else {
                local_34 = true;
            }
            bool _e49 = local_34;
            if (_e49) {
                break;
            }
            shown = r.y;
            last = r.x;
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

Ghost ghostOf(Particle p_14)
{
    Ghost gh = ConstructGhost(0u, 0u, 0u, 1.0, float2(1.0, 0.0), 0.0, 0.0, 0.0, 0u, false, 0.0);
    bool local_35 = (bool)0;
    bool local_36 = (bool)0;
    bool local_37 = (bool)0;
    bool local_38 = (bool)0;
    bool local_39 = (bool)0;
    bool local_40 = (bool)0;
    float shownAgo = -1.0;
    bool local_41 = (bool)0;

    const float2 _e16 = eatenOf(p_14);
    bool eaten = (_e16.x >= 0.0);
    const bool _e20 = stoneGhost(p_14);
    if ((p_14.kind != HUSK)) {
        local_35 = !(eaten);
    } else {
        local_35 = false;
    }
    bool _e28 = local_35;
    if (_e28) {
        local_36 = !(_e20);
    } else {
        local_36 = false;
    }
    bool _e33 = local_36;
    if (!(_e33)) {
        if ((p_14.age >= 2.56)) {
            local_38 = !(_e20);
        } else {
            local_38 = false;
        }
        bool _e44 = local_38;
        if (_e44) {
            local_39 = !(eaten);
        } else {
            local_39 = false;
        }
        bool _e49 = local_39;
        local_37 = _e49;
    } else {
        local_37 = true;
    }
    bool _e51 = local_37;
    if (!(_e51)) {
        local_40 = ((p_14.info & 15u) == 11u);
    } else {
        local_40 = true;
    }
    bool _e61 = local_40;
    if (_e61) {
        Ghost _e62 = gh;
        const Ghost ghost = _e62;
        return ghost;
    }
    if (_e20) {
        const float _e66 = calcShown(p_14.age);
        shownAgo = _e66;
        float _e67 = shownAgo;
        if ((_e67 >= 0.45)) {
            Ghost _e70 = gh;
            const Ghost ghost_1 = _e70;
            return ghost_1;
        }
    }
    const Sway _e72 = swayAt(p_14.id);
    uint k_6 = (_e72.look & 1023u);
    if (!((_e72.id != p_14.id))) {
        local_41 = (k_6 < FIRST_LIFE);
    } else {
        local_41 = true;
    }
    bool _e85 = local_41;
    if (_e85) {
        Ghost _e86 = gh;
        const Ghost ghost_2 = _e86;
        return ghost_2;
    }
    gh.how = (((p_14.info & 15u) == 3u) ? (((p_14.info & LITTER) != 0u) ? 2u : 1u) : 0u);
    uint _e110 = gh.how;
    uint _e117 = gh.how;
    const float _e123 = cellTempo(p_14.id);
    gh.t = ((p_14.age + (eaten ? _e16.y : 0.0)) / (((_e117 == 1u) ? 0.9 : ((_e110 == 2u) ? 1.152 : 1.6)) * _e123));
    gh.eat = max(_e16.x, 0.0);
    if (_e20) {
        gh.how = 3u;
        float _e140 = shownAgo;
        gh.t = min(((0.5 * min((p_14.age / 1.6), 1.0)) + ((0.5 * max(_e140, 0.0)) / 0.45)), 0.999);
    }
    float _e151 = gh.t;
    if ((_e151 >= 1.0)) {
        Ghost _e154 = gh;
        const Ghost ghost_3 = _e154;
        return ghost_3;
    }
    gh.kind = k_6;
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

float dryShown(Particle p_15)
{
    float _e3 = view.level;
    if ((_e3 >= 1.0)) {
        return 0.0;
    }
    const float _e9 = blockAt(524288u, p_15.pos);
    float _e12 = view.level;
    return smoothstep(0.0, 0.012, (_e9 - _e12));
}

float3 siltCol()
{
    float _e6 = view.matterGain;
    return (float3(0.3, 0.34, 0.46) * _e6);
}

float3 huskCol(Particle p_16)
{
    uint _e1 = p_16.col;
    float3 h = (float4(_e1 & 0xFF, _e1 >> 8 & 0xFF, _e1 >> 16 & 0xFF, _e1 >> 24) / 255.0).xyz;
    float _e20 = view.matterGain;
    return (((lerp((h * 0.6), float3(0.42, 0.28, 0.16), 0.55) * (0.25 + (p_16.energy * 0.6))) * _e20) * 1.4);
}

float crumbleAt(Particle p_17)
{
    bool local_42 = (bool)0;
    float t_4 = (float)0;
    float drawn = (float)0;
    uint k_3 = 1u;

    float a_5 = p_17.age;
    float _e6 = view.crumble[0].x;
    if (!((_e6 < 0.0))) {
        local_42 = (a_5 > 9.8);
    } else {
        local_42 = true;
    }
    bool _e15 = local_42;
    if (_e15) {
        return a_5;
    }
    float _e20 = view.crumble[0].x;
    if ((a_5 < _e20)) {
        return -1.0;
    }
    float _e27 = view.crumble[0].y;
    t_4 = _e27;
    float _e33 = view.crumble[0].x;
    drawn = _e33;
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e61 = k_3;
            k_3 = (_e61 + 1u);
        }
        loop_init_3 = false;
        uint _e37 = k_3;
        if ((_e37 < 8u)) {
        } else {
            break;
        }
        {
            uint _e42 = k_3;
            float4 c_1 = view.crumble[(_e42 >> 1u)];
            uint _e49 = k_3;
            float2 r_1 = (((_e49 & 1u) == 1u) ? c_1.zw : c_1.xy);
            if ((r_1.x >= a_5)) {
                float _e57 = t_4;
                return _e57;
            }
            t_4 = r_1.y;
            drawn = r_1.x;
        }
    }
    float _e63 = t_4;
    float _e64 = drawn;
    float _e69 = view.crumble[0].x;
    return max(_e63, (a_5 - ((_e64 - _e69) / 7.0)));
}

uint grainKind(uint id_7, bool reef, bool framboid)
{
    if (framboid) {
        return 0u;
    }
    const float _e6 = renderHash((id_7 ^ 2654435769u));
    return (reef ? ((_e6 < 0.3) ? 4u : ((_e6 < 0.55) ? 6u : ((_e6 < 0.75) ? 3u : ((_e6 < 0.88) ? 5u : 7u)))) : ((_e6 < 0.35) ? 0u : ((_e6 < 0.55) ? 1u : ((_e6 < 0.67) ? 2u : ((_e6 < 0.82) ? 3u : ((_e6 < 0.88) ? 4u : ((_e6 < 0.93) ? 5u : ((_e6 < 0.97) ? 6u : 7u))))))));
}

float2 grainSeed(uint id_8)
{
    const uint _e1 = pcgHash(id_8);
    const uint _e5 = pcgHash(id_8);
    return (float2(float((_e1 & 65535u)), float((_e5 >> 16u))) / (65536.0).xx);
}

float3 grainColor(uint id_9, bool reef_1, bool framboid_1, float3 tint)
{
    float3 base_1 = (float3)0;
    float3 mc = (0.0).xxx;
    float3 col = (float3)0;

    base_1 = tint;
    if (!(framboid_1)) {
        const float _e8 = renderHash((id_9 ^ 2246822507u));
        const uint _e12 = grainKind(id_9, reef_1, framboid_1);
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
    const float2 _e143 = grainSeed(id_9);
    float sx = _e143.x;
    float3 _e145 = col;
    return (_e145 * (!(framboid_1) ? (0.85 + (0.3 * sx)) : (0.75 + (0.5 * sx))));
}

float grainRadius(uint id_10, bool framboid_2)
{
    const float _e4 = renderHash((id_10 + 77u));
    return (0.2 * (framboid_2 ? 0.5 : (0.8 + (0.4 * _e4))));
}

float crumbleR(Particle p_18)
{
    const float _e7 = grainRadius(p_18.id, ((p_18.info & 15u) == 13u));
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

float sparkSun(Particle p_19)
{
    const float _e2 = sunAt(p_19.pos);
    const float _e6 = renderHash((p_19.id + 89u));
    return ((_e6 <= 0.3) ? _e2 : 0.0);
}

float2 sparkRock(uint id_11)
{
    const float _e3 = renderHash((id_11 + 101u));
    const float _e6 = renderHash((id_11 + 131u));
    const float _e9 = renderHash((id_11 + 151u));
    const float _e12 = renderHash((id_11 + 171u));
    float4 h_1 = float4(_e3, _e6, _e9, _e12);
    float _e16 = view.time;
    float2 a_6 = (((0.0015339808 * _e16) * floor((float2(700.0, 900.0) + (1100.0 * h_1.xy)))) + (6.2831855 * h_1.zw));
    return float2(sin(a_6.x), cos(a_6.y));
}

float sparkle(Particle p_20)
{
    const float _e1 = sparkSun(p_20);
    if ((_e1 <= 0.02)) {
        return 0.0;
    }
    const float2 _e6 = sparkRock(p_20.id);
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

Sprite spriteOfWith(Particle p_21, uint ii_2, Sway st_6, bool hasSt_3)
{
    float size_2 = 1.0;
    float3 col_1 = (float3)0;
    float3 live = (0.0).xxx;
    uint shape = 0u;
    float swim = 0.0;
    uint kind = (uint)0;
    Anim a_3 = ConstructAnim(1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 99.0, 0.0, false, false);
    float ct = 99.0;
    bool local_43 = (bool)0;
    bool local_44 = (bool)0;
    bool local_45 = (bool)0;
    bool local_46 = (bool)0;
    bool local_47 = (bool)0;
    bool local_48 = (bool)0;
    float b_1 = (float)0;
    bool local_49 = (bool)0;
    bool local_50 = (bool)0;
    bool local_51 = (bool)0;
    bool local_52 = (bool)0;
    bool local_53 = (bool)0;
    float iceN = 0.0;
    bool local_54 = (bool)0;
    bool local_55 = (bool)0;
    bool local_56 = (bool)0;
    bool local_57 = (bool)0;
    bool local_58 = (bool)0;
    bool local_59 = (bool)0;

    uint k_7 = p_21.kind;
    kind = k_7;
    const Ghost _e28 = ghostOf(p_21);
    uint cause = (p_21.info & 15u);
    if ((k_7 == SILT)) {
        if (!((cause == 7u))) {
            local_44 = (cause == 13u);
        } else {
            local_44 = true;
        }
        bool _e46 = local_44;
        local_43 = _e46;
    } else {
        local_43 = false;
    }
    bool _e48 = local_43;
    if (_e48) {
        const float _e49 = crumbleAt(p_21);
        ct = _e49;
    }
    float _e50 = ct;
    if (!((_e50 < 0.0))) {
        if ((k_7 == STONE)) {
            local_46 = (_e28.kind == 0u);
        } else {
            local_46 = false;
        }
        bool _e64 = local_46;
        local_45 = _e64;
    } else {
        local_45 = true;
    }
    bool _e66 = local_45;
    if (_e66) {
        float3 _e70 = live;
        Anim _e71 = a_3;
        const Sprite sprite = ConstructSprite((0.0).xxx, 14u, 0.0, 0.0, k_7, _e70, _e71, _e28);
        return sprite;
    }
    if (!((k_7 >= FIRST_LIFE))) {
        local_47 = (_e28.kind != 0u);
    } else {
        local_47 = true;
    }
    bool _e84 = local_47;
    if (_e84) {
        bool dead = (_e28.kind != 0u);
        kind = (dead ? _e28.kind : k_7);
        uint _e91 = kind;
        Genome g_5 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e91*224+0+0)), asuint(genomes.Load4(_e91*224+0+16)), asuint(genomes.Load4(_e91*224+0+32))), asuint(genomes.Load4(_e91*224+48)), asfloat(genomes.Load(_e91*224+64)), asfloat(genomes.Load(_e91*224+68)), asfloat(genomes.Load(_e91*224+72)), asfloat(genomes.Load(_e91*224+76)), asfloat(genomes.Load(_e91*224+80)), asfloat(genomes.Load(_e91*224+84)), asfloat(genomes.Load(_e91*224+88)), asfloat(genomes.Load(_e91*224+92)), asfloat(genomes.Load(_e91*224+96)), asfloat(genomes.Load(_e91*224+100)), asfloat(genomes.Load(_e91*224+104)), asfloat(genomes.Load(_e91*224+108)), asfloat(genomes.Load(_e91*224+112)), asfloat(genomes.Load(_e91*224+116)), asfloat(genomes.Load(_e91*224+120)), asfloat(genomes.Load(_e91*224+124)), asfloat(genomes.Load(_e91*224+128)), asfloat(genomes.Load(_e91*224+132)), asfloat(genomes.Load(_e91*224+136)), asfloat(genomes.Load(_e91*224+140)), asfloat(genomes.Load(_e91*224+144)), asfloat(genomes.Load(_e91*224+148)), asfloat(genomes.Load(_e91*224+152)), asuint(genomes.Load(_e91*224+156)), asuint(genomes.Load(_e91*224+160)), asuint(genomes.Load(_e91*224+164)), asfloat(genomes.Load(_e91*224+168)), asuint(genomes.Load(_e91*224+172)), asfloat(genomes.Load(_e91*224+176)), asfloat(genomes.Load(_e91*224+180)), asfloat(genomes.Load(_e91*224+184)), asfloat(genomes.Load(_e91*224+188)), asfloat(genomes.Load4(_e91*224+192)), asfloat(genomes.Load4(_e91*224+208)));
        const uint _e96 = roleOf(p_21.info);
        size_2 = (g_5.size * (1.0 - (0.12 * float((dead ? _e28.role : _e96)))));
        float _e107 = view.pointSize;
        float _e108 = size_2;
        const float _e110 = detailLOD((_e107 * _e108));
        if (!(dead)) {
            local_48 = (cause == CYST);
        } else {
            local_48 = false;
        }
        bool _e118 = local_48;
        a_3.sleep = float(_e118);
        a_3.fed = (p_21.energy / max(g_5.reproE, 0.01));
        if (dead) {
            float _e126 = size_2;
            float _e128 = size_2;
            const float _e129 = packRoom(_e28.pack, _e128);
            size_2 = (_e126 * _e129);
            float _e131 = size_2;
            size_2 = (_e131 * (1.0 - smoothstep(0.0, 1.0, _e28.eat)));
            a_3.fed = _e28.fed;
        } else {
            float _e141 = size_2;
            float _e142 = size_2;
            const float _e143 = packFitWith(p_21, ii_2, _e142, st_6, hasSt_3);
            size_2 = (_e141 * _e143);
            if ((_e110 > 0.0)) {
                const Anim _e148 = animOfWith(p_21, g_5.reproE, st_6, hasSt_3);
                a_3 = _e148;
            }
            float _e149 = size_2;
            Anim _e150 = a_3;
            const float _e151 = animScale(_e150);
            size_2 = (_e149 * _e151);
        }
        float sleep = a_3.sleep;
        swim = (min(g_5.swim, 1.0) * (1.0 - sleep));
        float _e162 = a_3.fed;
        float e_1 = clamp(_e162, 0.0, 1.4);
        b_1 = lerp((0.35 + (0.65 * e_1)), 0.62, sleep);
        const float _e173 = thermoOf(g_5);
        uint4 _e176 = asuint(intent.Load4(ii_2*16));
        uint4 it_3 = (dead ? (4294967295u).xxxx : _e176);
        const float _e181 = waterTempAt(p_21.pos);
        const float _e182 = thermoOf(g_5);
        if ((it_3.w != NONE)) {
            local_49 = (it_3.w != it_3.z);
        } else {
            local_49 = false;
        }
        bool _e198 = local_49;
        float warmth_1 = (_e181 + ((4.0 * _e182) * (1.0 + (0.5 * (float((it_3.z != NONE)) + float(_e198))))));
        const Thermal _e211 = thermalState(g_5, warmth_1, 0.25, 1.25, 0.5, 0.6);
        if (!(_e211.torpid)) {
            float _e214 = b_1;
            float _e229 = view.anim;
            b_1 = (_e214 * (1.0 + (((((1.0 - sleep) * (1.0 - (dead ? _e28.t : 0.0))) * g_5.pulse) * 0.6) * sin(((_e229 * (0.8 + (g_5.pulse * 4.0))) + (float(naga_mod(p_21.id, 1024u)) * 0.37))))));
        }
        if (!(dead)) {
            if (!((cause == 9u))) {
                local_51 = (cause == WOKE);
            } else {
                local_51 = true;
            }
            bool _e259 = local_51;
            local_50 = _e259;
        } else {
            local_50 = false;
        }
        bool _e261 = local_50;
        if (_e261) {
            float _e262 = b_1;
            bool _e271 = a_3.born;
            bool _e276 = a_3.seen;
            b_1 = (_e262 * (1.0 + (max(0.0, (1.0 - (p_21.age * 2.5))) * lerp(1.2, (_e271 ? 0.35 : 0.0), (_e276 ? _e110 : 0.0)))));
        }
        if (!(dead)) {
            local_52 = (cause == 8u);
        } else {
            local_52 = false;
        }
        bool _e291 = local_52;
        if (_e291) {
            float _e292 = b_1;
            const float _e295 = birthDur(p_21.id);
            b_1 = (_e292 * (1.0 + (2.0 * max(0.0, (1.0 - (p_21.age / _e295))))));
        }
        uint _e306 = p_21.col;
        col_1 = (float4(_e306 & 0xFF, _e306 >> 8 & 0xFF, _e306 >> 16 & 0xFF, _e306 >> 24) / 255.0).xyz;
        float3 _e309 = col_1;
        float3 _e314 = col_1;
        col_1 = lerp(_e309, ((float3(0.62, 0.66, 0.74) * dot(_e314, float3(0.3, 0.5, 0.2))) * 1.6), (0.5 * sleep));
        const bool _e326 = iceShownAny();
        float _e329 = view.level;
        if (!((_e329 < 1.0))) {
            local_53 = _e326;
        } else {
            local_53 = true;
        }
        bool _e336 = local_53;
        if (_e336) {
            const float _e337 = dryShown(p_21);
            if (_e326) {
                const float _e341 = iceShownAt(p_21.pos);
                iceN = smoothstep(0.35, 0.65, _e341);
            }
            float3 _e345 = col_1;
            float l_2 = dot(_e345, float3(0.3, 0.5, 0.2));
            float3 _e351 = col_1;
            col_1 = lerp(_e351, (float3(0.55, 0.38, 0.22) * (0.45 + (0.6 * l_2))), (0.85 * _e337));
            float _e364 = b_1;
            b_1 = (_e364 * (1.0 - (0.5 * _e337)));
            float _e370 = size_2;
            size_2 = (_e370 * (1.0 - (0.22 * _e337)));
            float3 _e376 = col_1;
            float _e386 = iceN;
            col_1 = lerp(_e376, (float3(0.8, 0.9, 1.0) * (0.85 + (0.5 * l_2))), (0.8 * _e386));
            float _e390 = b_1;
            float _e391 = iceN;
            b_1 = (_e390 * (1.0 + (0.15 * _e391)));
        }
        if (_e211.torpid) {
            float3 _e398 = col_1;
            float3 _e403 = col_1;
            col_1 = lerp(_e398, (float3(0.55, 0.7, 0.95) * dot(_e403, (0.33).xxx)), 0.5);
            float _e410 = b_1;
            b_1 = (_e410 * 0.6);
        }
        float3 _e413 = col_1;
        float3 _e418 = col_1;
        col_1 = lerp(_e413, (float3(1.0, 0.96, 0.9) * max(0.45, dot(_e418, float3(0.3, 0.5, 0.2)))), (0.6 * smoothstep(0.3, 1.0, _e211.x)));
        float3 _e434 = col_1;
        float3 _e435 = col_1;
        col_1 = lerp(_e434, ((_e435 * float3(1.25, 0.92, 0.72)) + float3(0.12, 0.04, 0.0)), (0.7 * _e173));
        float3 _e449 = col_1;
        float _e450 = b_1;
        float _e453 = view.pointGain;
        col_1 = (_e449 * (_e450 * _e453));
        if (dead) {
            float t_7 = _e28.t;
            if ((_e28.how == 1u)) {
                float flare = sin((3.1415927 * min((t_7 / 0.3), 1.0)));
                float _e467 = size_2;
                size_2 = (_e467 * (1.0 + (0.15 * flare)));
                float3 _e473 = col_1;
                col_1 = (_e473 * (1.0 + (0.9 * flare)));
            } else {
                if ((_e28.how == 3u)) {
                    const float2 _e482 = calcStage(t_7);
                    uint _e486 = p_21.col;
                    const float3 _e489 = grainColor(p_21.id, true, false, (float4(_e486 & 0xFF, _e486 >> 8 & 0xFF, _e486 >> 16 & 0xFF, _e486 >> 24) / 255.0).xyz);
                    float3 stoneRgb = (_e489 * 0.9);
                    float3 _e492 = col_1;
                    col_1 = (lerp(_e492, stoneRgb, smoothstep(0.08, 0.92, _e482.x)) * (1.0 - smoothstep(0.0, 1.0, _e482.y)));
                    float _e505 = size_2;
                    const float _e508 = grainRadius(p_21.id, false);
                    size_2 = lerp(_e505, ((_e508 * 0.65) / 0.085), smoothstep(0.08, 0.92, _e482.x));
                } else {
                    float3 _e518 = col_1;
                    float l_3 = dot(_e518, float3(0.3, 0.5, 0.2));
                    float3 _e524 = col_1;
                    col_1 = (lerp(_e524, ((l_3).xxx * float3(1.05, 0.92, 0.75)), (0.65 * smoothstep(0.0, 0.8, t_7))) * lerp(1.0, 0.55, t_7));
                    float _e541 = size_2;
                    size_2 = (_e541 * lerp(1.0, ((_e28.how == 2u) ? 0.6 : 0.85), smoothstep(0.0, 1.0, t_7)));
                }
            }
            float3 _e554 = col_1;
            live = _e554;
            const float _e556 = ghostFade(_e28.how, t_7);
            float3 _e557 = col_1;
            const float3 _e558 = huskCol(p_21);
            col_1 = lerp(_e557, _e558, _e556);
            float _e560 = size_2;
            size_2 = lerp(_e560, 0.62, _e556);
        }
    } else {
        if ((k_7 == SILT)) {
            if (!((cause == 3u))) {
                local_55 = (cause == 4u);
            } else {
                local_55 = true;
            }
            bool _e575 = local_55;
            local_54 = _e575;
        } else {
            local_54 = false;
        }
        bool _e577 = local_54;
        if (_e577) {
            const float _e582 = cellTempo(p_21.id);
            local_56 = (p_21.age < (0.6 * _e582));
        } else {
            local_56 = false;
        }
        bool _e587 = local_56;
        if (_e587) {
            const float _e590 = cellTempo(p_21.id);
            float t_8 = (p_21.age / (0.6 * _e590));
            shape = 12u;
            size_2 = lerp(0.62, 0.32, t_8);
            const float3 _e598 = huskCol(p_21);
            const float3 _e599 = siltCol();
            col_1 = lerp(_e598, _e599, t_8);
        } else {
            float _e601 = ct;
            if ((_e601 < 1.8)) {
                float _e604 = ct;
                float u_5 = (_e604 / 1.8);
                shape = 14u;
                const float _e608 = crumbleR(p_21);
                float _e611 = view.pointSize;
                size_2 = lerp((_e608 / _e611), 0.4, smoothstep(0.35, 1.0, u_5));
                uint _e626 = p_21.col;
                const float3 _e629 = grainColor(p_21.id, ((p_21.info & CRUMB_REEF) != 0u), (cause == 13u), (float4(_e626 & 0xFF, _e626 >> 8 & 0xFF, _e626 >> 16 & 0xFF, _e626 >> 24) / 255.0).xyz);
                const float3 _e630 = siltCol();
                col_1 = lerp(_e629, _e630, smoothstep(0.3, 1.0, u_5));
            } else {
                if ((k_7 == SILT)) {
                    const float2 _e639 = eatenOf(p_21);
                    local_57 = (_e639.x >= 0.0);
                } else {
                    local_57 = false;
                }
                bool _e644 = local_57;
                if (_e644) {
                    const float2 _e645 = eatenOf(p_21);
                    float ex = _e645.x;
                    size_2 = (0.62 * (1.0 - smoothstep(0.0, 1.0, ex)));
                    shape = 12u;
                    uint _e655 = p_21.col;
                    float3 h_2 = (float4(_e655 & 0xFF, _e655 >> 8 & 0xFF, _e655 >> 16 & 0xFF, _e655 >> 24) / 255.0).xyz;
                    float _e670 = view.matterGain;
                    col_1 = (((lerp((h_2 * 0.6), float3(0.42, 0.28, 0.16), 0.55) * 0.55) * _e670) * 1.4);
                } else {
                    if ((k_7 == SILT)) {
                        size_2 = 0.4;
                        const float3 _e677 = siltCol();
                        float _e680 = view.pointSize;
                        float _e681 = size_2;
                        col_1 = (_e677 * lerp(0.85, 1.0, smoothstep(0.5, 2.0, (_e680 * _e681))));
                        float3 _e690 = col_1;
                        const float _e691 = sparkle(p_21);
                        float _e694 = view.pointSize;
                        float _e695 = size_2;
                        col_1 = (_e690 * (1.0 + (_e691 * (1.0 - smoothstep(1.5, 4.0, (_e694 * _e695))))));
                    } else {
                        float fresh = smoothstep(0.0, 0.3, p_21.age);
                        size_2 = (((cause == 11u) ? 0.42 : 0.62) * lerp(0.4, 1.0, fresh));
                        shape = 12u;
                        const float3 _e720 = huskCol(p_21);
                        col_1 = (_e720 * fresh);
                    }
                }
            }
        }
    }
    float _e724 = view.pointSize;
    float _e725 = size_2;
    const float _e727 = detailLOD((_e724 * _e725));
    float grow = (1.0 - _e727);
    const bool _e730 = focusPass(p_21, ii_2);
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
        float _e760 = size_2;
        size_2 = (_e760 * 0.7);
    } else {
        uint _e765 = view.focusOn;
        if ((_e765 == 1u)) {
            float3 _e768 = col_1;
            col_1 = (_e768 * 1.6);
            float3 _e771 = live;
            live = (_e771 * 1.6);
            float _e774 = size_2;
            size_2 = (_e774 * (1.0 + (0.12 * grow)));
        }
    }
    uint _e782 = view.memberN;
    if ((_e782 > 0u)) {
        uint _e789 = view.memberKind;
        local_58 = (k_7 == _e789);
    } else {
        local_58 = false;
    }
    bool _e792 = local_58;
    if (_e792) {
        const bool _e796 = isMember(p_21.id);
        local_59 = _e796;
    } else {
        local_59 = false;
    }
    bool _e798 = local_59;
    if (_e798) {
        float3 _e799 = col_1;
        float3 _e804 = col_1;
        float _e815 = view.time;
        col_1 = (lerp(_e799, (float3(1.0, 0.97, 0.9) * max(1.0, dot(_e804, (0.33).xxx))), 0.35) * (1.25 + (0.2 * sin((_e815 * 4.0)))));
        float _e824 = size_2;
        size_2 = (_e824 * (1.0 + (0.15 * grow)));
    }
    uint _e833 = view.selId;
    if ((p_21.id == _e833)) {
        float3 _e835 = col_1;
        col_1 = ((_e835 * 1.5) + (0.5).xxx);
        float3 _e841 = live;
        live = ((_e841 * 1.5) + (0.5).xxx);
        float _e847 = size_2;
        float _e848 = size_2;
        size_2 = lerp(_e847, (max(_e848, 1.2) * 1.5), grow);
    }
    float3 _e854 = col_1;
    uint _e855 = shape;
    float _e858 = view.pointSize;
    float _e859 = size_2;
    float _e863 = swim;
    uint _e864 = kind;
    float3 _e865 = live;
    Anim _e866 = a_3;
    const Sprite sprite_1 = ConstructSprite(_e854, _e855, max((_e858 * _e859), 0.9), _e863, _e864, _e865, _e866, _e28);
    return sprite_1;
}

Sprite spriteOf(Particle p_22, uint ii_3)
{
    Sway st_7 = (Sway)0;
    bool hasSt_4 = false;

    if ((p_22.kind >= FIRST_LIFE)) {
        const Sway _e9 = swayAt(p_22.id);
        st_7 = _e9;
        Sway _e10 = st_7;
        const bool _e12 = swayFresh(_e10, p_22.id);
        hasSt_4 = _e12;
    }
    Sway _e13 = st_7;
    bool _e14 = hasSt_4;
    const Sprite _e15 = spriteOfWith(p_22, ii_3, _e13, _e14);
    const Sprite sprite_2 = _e15;
    return sprite_2;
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

VertexOutput_vsPointFar vsPointFar(uint vi : SV_VertexID, uint inst : SV_InstanceID)
{
    SmallPO o = (SmallPO)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;

    const uint _e2 = pointAt(inst);
    Particle p_23 = ConstructParticle(asfloat(parts.Load2(_e2*40+0)), asfloat(parts.Load2(_e2*40+8)), asuint(parts.Load(_e2*40+16)), asfloat(parts.Load(_e2*40+20)), asfloat(parts.Load(_e2*40+24)), asuint(parts.Load(_e2*40+28)), asuint(parts.Load(_e2*40+32)), asuint(parts.Load(_e2*40+36)));
    o.pos = float4(2.0, 2.0, 0.0, 1.0);
    if ((p_23.kind == STONE)) {
        const bool _e18 = stoneGhost(p_23);
        local = !(_e18);
    } else {
        local = false;
    }
    bool _e21 = local;
    if (!(_e21)) {
        local_1 = (p_23.kind == FRAMBOID);
    } else {
        local_1 = true;
    }
    bool _e29 = local_1;
    if (_e29) {
        SmallPO _e30 = o;
        const SmallPO smallpo = _e30;
        const VertexOutput_vsPointFar smallpo_1 = { smallpo.uv, smallpo.col, smallpo.shape, smallpo.pos };
        return smallpo_1;
    }
    const float2 _e31 = drawnPos(p_23);
    float2 _e34 = view.cam;
    const float2 _e36 = wrapd((_e31 - _e34));
    float _e39 = view.ppu;
    float2 d_2 = (_e36 * _e39);
    float2 _e44 = view.res;
    float _e49 = view.pointSize;
    if (any((abs(d_2) > ((_e44 * 0.5) + (max(60.0, (2.0 * _e49))).xx)))) {
        SmallPO _e58 = o;
        const SmallPO smallpo_2 = _e58;
        const VertexOutput_vsPointFar smallpo_2_ = { smallpo_2.uv, smallpo_2.col, smallpo_2.shape, smallpo_2.pos };
        return smallpo_2_;
    }
    const Sprite _e59 = spriteOf(p_23, _e2);
    if ((_e59.px <= 0.0)) {
        SmallPO _e63 = o;
        const SmallPO smallpo_3 = _e63;
        const VertexOutput_vsPointFar smallpo_3_ = { smallpo_3.uv, smallpo_3.col, smallpo_3.shape, smallpo_3.pos };
        return smallpo_3_;
    }
    float footprint = ((_e59.kind >= FIRST_LIFE) ? 0.85 : 1.0);
    float2 corner = ((float2(float((vi & 1u)), float((vi >> 1u))) * 2.0) - (1.0).xx);
    const float4 _e87 = toClip((d_2 + ((corner * _e59.px) * footprint)));
    o.pos = _e87;
    o.uv = (corner * footprint);
    o.col = _e59.col;
    o.shape = ((_e59.shape & 255u) | ((p_23.kind >= FIRST_LIFE) ? 256u : 0u));
    SmallPO _e103 = o;
    const SmallPO smallpo_4 = _e103;
    const VertexOutput_vsPointFar smallpo_4_ = { smallpo_4.uv, smallpo_4.col, smallpo_4.shape, smallpo_4.pos };
    return smallpo_4_;
}
