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

struct Views {
    int4 first[2];
    uint4 count[2];
    uint4 grid;
};

static const uint FIRST_LIFE = 5u;
static const uint HUSK = 2u;
static const uint CYST = 14u;
static const uint STONE = 3u;
static const uint FRAMBOID = 4u;
static const uint NONE = 4294967295u;
static const uint JELLY_TORN = 1073741824u;
static const uint TEAR_HEAL = 138u;
static const uint TOUCH_IDX = 134217727u;
static const uint TOUCH_LEAVING = 134217728u;
static const uint TOUCH_AGE_MAX = 15u;
static const uint LOOK_BORN = 4096u;
static const uint LOOK_NOVEL = 2097152u;
static const uint LIVE_AT = 524289u;
static const uint TOUCH_N = 6u;
static const uint NEAR_N = 1024u;
static const uint NEAR_FEW = 64u;
static const uint NEAR_EDGES = 325u;
static const uint OWN_MORE = 512u;

ByteAddressBuffer intent : register(t1);
ByteAddressBuffer parts : register(t2);
cbuffer views : register(b4) { Views views; }
ByteAddressBuffer cellStart : register(t5);
RWByteAddressBuffer touch : register(u6);
ByteAddressBuffer genomes : register(t7);
RWByteAddressBuffer sway : register(u8);
groupshared uint stale;
groupshared uint nearPos[1024];
groupshared uint nearKey[1024];
groupshared uint nearSorted[1024];
groupshared uint binAt[325];
groupshared uint nearCount;
groupshared uint nearMaxSize;
groupshared uint nearUniform;
groupshared uint ownMore[512];

float atan2z(float y, float x)
{
    bool local_78 = (bool)0;

    if ((x == 0.0)) {
        local_78 = (y == 0.0);
    } else {
        local_78 = false;
    }
    bool _e10 = local_78;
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

uint pcgHash(uint v_1)
{
    uint s_1 = ((v_1 * 747796405u) + 2891336453u);
    uint w = (((s_1 >> ((s_1 >> 28u) + 4u)) ^ s_1) * 277803737u);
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

float budGrowth(float age_1, float dur)
{
    float t_3 = (clamp((age_1 / dur), 0.0, 1.0) - 1.0);
    return ((1.0 + (((2.0 * t_3) * t_3) * t_3)) + (t_3 * t_3));
}

int2 naga_mod(int2 lhs, int2 rhs) {
    int2 divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint2 liveRange(uint3 wg_1)
{
    uint v_2 = wg_1.z;
    uint4 _e6 = views.count[v_2];
    if (any((wg_1.xy >= _e6.xy))) {
        return (0u).xx;
    }
    uint4 _e14 = views.grid;
    int2 g = int2(_e14.xy);
    int4 _e20 = views.first[v_2];
    int2 at_1 = asint(asuint(_e20.xy) + asuint(int2(wg_1.xy)));
    if ((v_2 == 1u)) {
        int4 _e30 = views.first[0];
        int4 _e36 = views.first[0];
        int2 o_1 = asint(asuint(asint(asuint(at_1) - asuint(_e30.xy))) - asuint(asint(asuint(g) * asuint(naga_f2i32(floor((float2(asint(asuint(at_1) - asuint(_e36.xy))) / float2(g))))))));
        uint4 _e50 = views.count[0];
        if (all((uint2(o_1) < _e50.xy))) {
            return (0u).xx;
        }
    }
    int2 c_10 = naga_mod(asint(asuint(naga_mod(at_1, g)) + asuint(g)), g);
    uint _e64 = views.grid.x;
    uint cell = ((uint(c_10.y) * _e64) + uint(c_10.x));
    uint s0_ = asuint(cellStart.Load(cell*4));
    uint _e76 = asuint(cellStart.Load((LIVE_AT + cell)*4));
    uint _e82 = asuint(cellStart.Load((cell + 1u)*4));
    return uint2(s0_, min((s0_ + _e76), _e82));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint swaySlot2_(uint id_3, uint n)
{
    uint a = naga_mod(id_3, n);
    uint b_2 = naga_mod((((id_3 ^ (id_3 >> 16u)) * 73244475u) ^ 2654435769u), n);
    return ((b_2 == a) ? naga_mod((a + 1u), n) : b_2);
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint keptSlot(uint id_4)
{
    bool local_79 = (bool)0;
    bool local_80 = (bool)0;

    uint n_1 = ((NagaBufferLengthRW(sway) - 0) / 120);
    uint a_1 = naga_mod(id_4, n_1);
    uint _e8 = views.count[0].w;
    float last = asfloat(_e8);
    uint _e13 = asuint(sway.Load(0+a_1*120));
    if ((_e13 == id_4)) {
        float _e20 = asfloat(sway.Load(12+a_1*120));
        local_79 = (_e20 == last);
    } else {
        local_79 = false;
    }
    bool _e23 = local_79;
    if (_e23) {
        return a_1;
    }
    const uint _e24 = swaySlot2_(id_4, n_1);
    uint _e28 = asuint(sway.Load(0+_e24*120));
    if ((_e28 == id_4)) {
        float _e35 = asfloat(sway.Load(12+_e24*120));
        local_80 = (_e35 == last);
    } else {
        local_80 = false;
    }
    bool _e38 = local_80;
    if (_e38) {
        return _e24;
    }
    return NONE;
}

uint heldSlot(uint id_5)
{
    uint n_2 = ((NagaBufferLengthRW(sway) - 0) / 120);
    uint _e7 = asuint(sway.Load(0+naga_mod(id_5, n_2)*120));
    if ((_e7 == id_5)) {
        return naga_mod(id_5, n_2);
    }
    const uint _e10 = swaySlot2_(id_5, n_2);
    uint _e15 = asuint(sway.Load(0+_e10*120));
    return ((_e15 == id_5) ? _e10 : NONE);
}

uint recordSlot(uint id_6, float now)
{
    float real = (float)0;
    float simAge = (float)0;
    bool local_81 = (bool)0;
    bool local_82 = (bool)0;

    uint n_3 = ((NagaBufferLengthRW(sway) - 0) / 120);
    uint a_2 = naga_mod(id_6, n_3);
    uint _e8 = asuint(sway.Load(0+a_2*120));
    if ((_e8 == id_6)) {
        return a_2;
    }
    float _e13 = asfloat(sway.Load(12+a_2*120));
    real = (now - _e13);
    float _e16 = real;
    if ((_e16 < 0.0)) {
        float _e19 = real;
        real = (_e19 + 4096.0);
    }
    uint _e25 = views.grid.w;
    float _e30 = asfloat(sway.Load(36+a_2*120));
    simAge = (asfloat(_e25) - _e30);
    float _e33 = simAge;
    if ((_e33 < 0.0)) {
        float _e36 = simAge;
        simAge = (_e36 + 4096.0);
    }
    const uint _e39 = swaySlot2_(id_6, n_3);
    uint _e43 = asuint(sway.Load(0+_e39*120));
    if (!((_e43 == id_6))) {
        float _e48 = real;
        local_81 = (_e48 < 0.5);
    } else {
        local_81 = true;
    }
    bool _e52 = local_81;
    if (!(_e52)) {
        float _e56 = simAge;
        local_82 = (_e56 < 2.0);
    } else {
        local_82 = true;
    }
    bool _e60 = local_82;
    return (_e60 ? _e39 : a_2);
}

float drawnSize(Particle p)
{
    float _e5 = asfloat(genomes.Load(124+p.kind*224));
    const uint _e7 = roleOf(p.info);
    return (_e5 * (1.0 - (0.12 * float(_e7))));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

void nearAdd(uint j_3, float2 d_6, float size, bool own)
{
    bool local_83 = (bool)0;

    uint q_2 = naga_f2u32(round((clamp(size, 0.0, 3.99) * 128.0)));
    uint _e12; InterlockedMax(nearMaxSize, q_2, _e12);
    uint _e15; InterlockedAdd(nearCount, 1u, _e15);
    if ((_e15 < NEAR_N)) {
        float2 _e21 = (d_6 * 0.5);
        nearPos[min(uint(_e15), 1023u)] = uint((int(round(clamp(_e21[0], -1.0, 1.0) * 32767.0)) & 0xFFFF) | ((int(round(clamp(_e21[1], -1.0, 1.0) * 32767.0)) & 0xFFFF) << 16));
        nearKey[min(uint(_e15), 1023u)] = ((j_3 << 9u) | q_2);
        return;
    } else {
        if (own) {
            local_83 = (_e15 < 1536u);
        } else {
            local_83 = false;
        }
        bool _e33 = local_83;
        if (_e33) {
            ownMore[min(uint((_e15 - NEAR_N)), 511u)] = j_3;
            return;
        } else {
            return;
        }
    }
}

int2 nearBin(float2 d_7)
{
    return clamp(naga_f2i32(floor(((d_7 + (1.125).xx) / (0.125).xx))), (int(0)).xx, (int(17)).xx);
}

uint nearBinOf(uint e_1)
{
    uint _e3 = nearPos[min(uint(e_1), 1023u)];
    const int2 _e7 = nearBin(((float2(int2(_e3 << 16, _e3) >> 16) / 32767.0) * 2.0));
    return uint(asint(asuint(asint(asuint(_e7.y) * asuint(int(18)))) + asuint(_e7.x)));
}

int naga_abs(int val) {
    return val >= 0 ? val : asint(-asuint(val));
}

int naga_neg(int val) {
    return asint(-asuint(val));
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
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

float ZeroValuefloat() {
    return (float)0;
}

typedef uint ret_ZeroValuearray6_uint_[6];
ret_ZeroValuearray6_uint_ ZeroValuearray6_uint_() {
    return (uint[6])0;
}

typedef float ret_ZeroValuearray6_float_[6];
ret_ZeroValuearray6_float_ ZeroValuearray6_float_() {
    return (float[6])0;
}

typedef uint ret_ZeroValuearray12_uint_[12];
ret_ZeroValuearray12_uint_ ZeroValuearray12_uint_() {
    return (uint[12])0;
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

uint NagaBufferLength(ByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

[numthreads(64, 1, 1)]
void contactGather(uint3 wg : SV_GroupID, uint l : SV_GroupIndex)
{
    if (l == 0) {
        stale = (uint)0;
    }
    [loop]
    for (uint zero_flat_index = l; zero_flat_index < 1024u; zero_flat_index += 64u) {
        uint zero_index = zero_flat_index;
        nearPos[zero_index] = (uint)0;
    }
    [loop]
    for (uint zero_flat_index_1 = l; zero_flat_index_1 < 1024u; zero_flat_index_1 += 64u) {
        uint zero_index_1 = zero_flat_index_1;
        nearKey[zero_index_1] = (uint)0;
    }
    [loop]
    for (uint zero_flat_index_2 = l; zero_flat_index_2 < 1024u; zero_flat_index_2 += 64u) {
        uint zero_index_2 = zero_flat_index_2;
        nearSorted[zero_index_2] = (uint)0;
    }
    [loop]
    for (uint zero_flat_index_3 = l; zero_flat_index_3 < 325u; zero_flat_index_3 += 64u) {
        uint zero_index_3 = zero_flat_index_3;
        binAt[zero_index_3] = (uint)0;
    }
    if (l == 0) {
        nearCount = (uint)0;
    }
    if (l == 0) {
        nearMaxSize = (uint)0;
    }
    if (l == 0) {
        nearUniform = (uint)0;
    }
    [loop]
    for (uint zero_flat_index_4 = l; zero_flat_index_4 < 512u; zero_flat_index_4 += 64u) {
        uint zero_index_4 = zero_flat_index_4;
        ownMore[zero_index_4] = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    bool local = (bool)0;
    uint j = (uint)0;
    bool local_1 = (bool)0;
    uint j_1 = (uint)0;
    float2 d = (float2)0;
    uint k = (uint)0;
    uint j_2 = (uint)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    float2 d_1 = (float2)0;
    float sz = (float)0;
    uint b = (uint)0;
    uint rank[16] = (uint[16])0;
    uint t = 0u;
    uint at = 0u;
    uint b_1 = 0u;
    uint t_1 = 0u;
    bool local_8 = (bool)0;
    uint o = (uint)0;
    uint i = (uint)0;
    float2 pd = (float2)0;
    uint best[6] = (uint[6])0;
    float key[6] = (float[6])0;
    uint c = (uint)0;
    bool local_9 = (bool)0;
    uint prevT[6] = (uint[6])0;
    bool local_10 = (bool)0;
    bool steady = (bool)0;
    bool sawNone = (bool)0;
    uint c_1 = (uint)0;
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;
    uint c_2 = (uint)0;
    bool local_13 = (bool)0;
    int ring = (int)0;
    int dy = (int)0;
    bool local_14 = (bool)0;
    int dx = (int)0;
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;
    uint s = (uint)0;
    float k_1 = (float)0;
    bool local_17 = (bool)0;
    uint c_3 = (uint)0;
    bool local_18 = (bool)0;
    uint cand[12] = (uint[12])0;
    uint candA[12] = (uint[12])0;
    uint nc = (uint)0;
    uint c_4 = (uint)0;
    uint age = (uint)0;
    uint q = (uint)0;
    bool local_19 = (bool)0;
    uint q_1 = (uint)0;
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;
    bool kept = (bool)0;
    uint c_5 = (uint)0;
    bool local_22 = (bool)0;
    uint c_6 = (uint)0;
    uint bi = (uint)0;
    uint ba = (uint)0;
    uint e = (uint)0;
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    uint t_2 = (uint)0;
    float dt = (float)0;
    float2 bend = (float2)0;
    float2 bend2_ = (float2)0;
    float2 squash = (float2)0;
    float2 rate = (float2)0;
    float2 pear = (float2)0;
    float2 pearV = (float2)0;
    float2 visOff = (float2)0;
    float2 visVel = (float2)0;
    float2 vel = (float2)0;
    float2 rawVel = (float2)0;
    float2 face = (float2)0;
    float faceOmega = (float)0;
    float paceEased = (float)0;
    uint mealCol = (uint)0;
    uint actInfo = (uint)0;
    float actAge = (float)0;
    float actDur = (float)0;
    float2 actTarget = (float2)0;
    float pack = (float)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;
    float aimAng = (float)0;
    float turnDrive = (float)0;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;
    float2 dAct = (float2)0;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;
    float ang = (float)0;
    float ks = (float)0;
    float sw = (float)0;
    bool local_32 = (bool)0;
    float sdt = (float)0;
    bool local_33 = (bool)0;
    bool local_34 = (bool)0;
    bool local_35 = (bool)0;
    bool born = (bool)0;
    bool local_36 = (bool)0;
    bool novel = (bool)0;
    bool local_37 = (bool)0;
    bool local_38 = (bool)0;
    float fed = (float)0;
    float sleep = (float)0;
    float2 ev = (float2)0;
    float markSize = (float)0;
    uint biteAt = (uint)0;
    float2 shift = (float2)0;
    float seenE = (float)0;
    uint young = (uint)0;
    uint stranger = (uint)0;
    float kinW = (float)0;
    uint c_7 = (uint)0;
    bool local_39 = (bool)0;
    bool local_40 = (bool)0;
    float2 d_2 = (float2)0;
    bool local_41 = (bool)0;
    bool local_42 = (bool)0;
    bool local_43 = (bool)0;
    bool local_44 = (bool)0;
    bool local_45 = (bool)0;
    bool local_46 = (bool)0;
    bool local_47 = (bool)0;
    bool local_48 = (bool)0;
    float toward = (float)0;
    float2 d_3 = (float2)0;
    bool local_49 = (bool)0;
    bool local_50 = (bool)0;
    bool local_51 = (bool)0;
    bool local_52 = (bool)0;
    float2 d_4 = (float2)0;
    uint mother = (uint)0;
    bool kinFound = (bool)0;
    bool local_53 = (bool)0;
    bool local_54 = (bool)0;
    float fit = (float)0;
    uint c_8 = (uint)0;
    bool local_55 = (bool)0;
    bool local_56 = (bool)0;
    float2 dm = (float2)0;
    bool local_57 = (bool)0;
    bool local_58 = (bool)0;
    bool local_59 = (bool)0;
    bool local_60 = (bool)0;
    uint c_9 = (uint)0;
    bool local_61 = (bool)0;
    float2 shiftT = (float2)0;
    bool haveT = (bool)0;
    float2 d_5 = (float2)0;
    bool local_62 = (bool)0;
    bool local_63 = (bool)0;
    bool local_64 = (bool)0;
    bool local_65 = (bool)0;
    bool local_66 = (bool)0;
    float2 anchor = (float2)0;
    bool local_67 = (bool)0;
    bool local_68 = (bool)0;
    bool local_69 = (bool)0;
    bool local_70 = (bool)0;
    bool local_71 = (bool)0;
    bool local_72 = (bool)0;
    bool local_73 = (bool)0;
    float2 p0_ = (float2)0;
    uint k_2 = (uint)0;
    float2 qd = (float2)0;
    bool local_74 = (bool)0;
    bool local_75 = (bool)0;
    bool local_76 = (bool)0;
    bool local_77 = (bool)0;

    const uint2 _e2 = liveRange(wg);
    uint4 _e5 = views.grid;
    int2 g_1 = int2(_e5.xy);
    float2 world = float2(g_1);
    int4 _e13 = views.first[wg.z];
    int2 at_2 = naga_mod(asint(asuint(naga_mod(asint(asuint(_e13.xy) + asuint(int2(wg.xy))), g_1)) + asuint(g_1)), g_1);
    float2 center_ = (float2(at_2) + (0.5).xx);
    int _e29 = views.first[0].w;
    uint every = uint(_e29);
    uint tile = ((every == 4u) ? (uint((at_2.x & int(1))) + (2u * uint((at_2.y & int(1))))) : (uint(asint(asuint(at_2.x) + asuint(at_2.y))) & 1u));
    if (!((every <= 1u))) {
        int _e60 = views.first[0].z;
        local = (naga_mod((tile + uint(_e60)), every) == 0u);
    } else {
        local = true;
    }
    bool turn = local;
    if ((l == 0u)) {
        { uint dummy = 0; InterlockedExchange(nearCount, 0u, dummy); }
        { uint dummy_1 = 0; InterlockedExchange(nearMaxSize, 0u, dummy_1); }
        { uint dummy_2 = 0; InterlockedExchange(stale, (turn ? 1u : 0u), dummy_2); }
    }
    GroupMemoryBarrierWithGroupSync();
    j = (_e2.x + l);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e103 = j;
            j = (_e103 + 64u);
        }
        loop_init = false;
        uint _e81 = j;
        if ((_e81 < (turn ? _e2.x : _e2.y))) {
        } else {
            break;
        }
        {
            uint _e87 = j;
            Particle q_3 = ConstructParticle(asfloat(parts.Load2(_e87*40+0)), asfloat(parts.Load2(_e87*40+8)), asuint(parts.Load(_e87*40+16)), asfloat(parts.Load(_e87*40+20)), asfloat(parts.Load(_e87*40+24)), asuint(parts.Load(_e87*40+28)), asuint(parts.Load(_e87*40+32)), asuint(parts.Load(_e87*40+36)));
            if ((q_3.kind >= FIRST_LIFE)) {
                const uint _e96 = keptSlot(q_3.id);
                local_1 = (_e96 == NONE);
            } else {
                local_1 = false;
            }
            bool _e100 = local_1;
            if (_e100) {
                { uint dummy_3 = 0; InterlockedExchange(stale, 1u, dummy_3); }
            }
        }
    }
    GroupMemoryBarrierWithGroupSync();
    if ((l == 0u)) {
        uint _e110; InterlockedOr(stale, 0, _e110);
        nearUniform = _e110;
    }
    GroupMemoryBarrierWithGroupSync();
    uint _e112 = nearUniform;
    GroupMemoryBarrierWithGroupSync();
    bool search = (_e112 != 0u);
    j_1 = (_e2.x + l);
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e143 = j_1;
            j_1 = (_e143 + 64u);
        }
        loop_init_1 = false;
        uint _e118 = j_1;
        if ((_e118 < (search ? _e2.y : _e2.x))) {
        } else {
            break;
        }
        {
            uint _e124 = j_1;
            Particle q_4 = ConstructParticle(asfloat(parts.Load2(_e124*40+0)), asfloat(parts.Load2(_e124*40+8)), asuint(parts.Load(_e124*40+16)), asfloat(parts.Load(_e124*40+20)), asfloat(parts.Load(_e124*40+24)), asuint(parts.Load(_e124*40+28)), asuint(parts.Load(_e124*40+32)), asuint(parts.Load(_e124*40+36)));
            if ((q_4.kind < FIRST_LIFE)) {
                continue;
            }
            d = (q_4.pos - center_);
            float2 _e133 = d;
            float2 _e134 = d;
            d = (_e133 - (world * round((_e134 / world))));
            uint _e139 = j_1;
            float2 _e140 = d;
            const float _e141 = drawnSize(q_4);
            nearAdd(_e139, _e140, _e141, true);
        }
    }
    GroupMemoryBarrierWithGroupSync();
    if ((l == 0u)) {
        uint _e150; InterlockedOr(nearCount, 0, _e150);
        nearUniform = _e150;
    }
    GroupMemoryBarrierWithGroupSync();
    uint _e152 = nearUniform;
    GroupMemoryBarrierWithGroupSync();
    k = ((_e152 > 0u) ? 0u : 9u);
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e348 = k;
            k = (_e348 + 1u);
        }
        loop_init_2 = false;
        uint _e159 = k;
        if ((_e159 < 9u)) {
        } else {
            break;
        }
        {
            uint _e162 = k;
            uint _e168 = k;
            int2 c_11 = naga_mod(asint(asuint(naga_mod(asint(asuint(at_2) + asuint(int2(asint(asuint(int(naga_mod(_e162, 3u))) - asuint(int(1))), asint(asuint(int(naga_div(_e168, 3u))) - asuint(int(1)))))), g_1)) + asuint(g_1)), g_1);
            uint _e184 = views.grid.x;
            uint cell_1 = ((uint(c_11.y) * _e184) + uint(c_11.x));
            uint end = asuint(cellStart.Load((cell_1 + 1u)*4));
            uint _e196 = asuint(cellStart.Load(cell_1*4));
            uint _e202 = asuint(cellStart.Load((LIVE_AT + cell_1)*4));
            uint _e205 = asuint(cellStart.Load(cell_1*4));
            uint _e208 = k;
            uint start = (_e196 + ((_e208 == 4u) ? min(_e202, (end - _e205)) : 0u));
            j_2 = (start + l);
            uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
            bool loop_init_3 = true;
            while(true) {
                if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
                loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
                if (!loop_init_3) {
                    uint _e344 = j_2;
                    j_2 = (_e344 + 64u);
                }
                loop_init_3 = false;
                uint _e215 = j_2;
                if ((_e215 < end)) {
                } else {
                    break;
                }
                {
                    uint _e218 = j_2;
                    uint kind = asuint(parts.Load(16+_e218*40));
                    if (!((kind == STONE))) {
                        local_2 = (kind == FRAMBOID);
                    } else {
                        local_2 = true;
                    }
                    bool isStone = local_2;
                    bool isHusk = (kind == HUSK);
                    if (!((kind >= FIRST_LIFE))) {
                        local_3 = isStone;
                    } else {
                        local_3 = true;
                    }
                    bool _e239 = local_3;
                    if (!(_e239)) {
                        local_4 = isHusk;
                    } else {
                        local_4 = true;
                    }
                    bool _e244 = local_4;
                    if (!(isStone)) {
                        local_5 = isHusk;
                    } else {
                        local_5 = true;
                    }
                    bool _e249 = local_5;
                    uint _e250 = k;
                    if (!(((_e250 == 4u) ? _e249 : _e244))) {
                        continue;
                    }
                    if (isHusk) {
                        uint _e258 = j_2;
                        float _e261 = asfloat(parts.Load(24+_e258*40));
                        if (!((_e261 >= 2.56))) {
                            uint _e268 = j_2;
                            uint _e271 = asuint(parts.Load(36+_e268*40));
                            local_7 = ((_e271 & 15u) == 11u);
                        } else {
                            local_7 = true;
                        }
                        bool _e277 = local_7;
                        local_6 = _e277;
                    } else {
                        local_6 = false;
                    }
                    bool _e279 = local_6;
                    if (_e279) {
                        continue;
                    }
                    uint _e281 = j_2;
                    float2 _e284 = asfloat(parts.Load2(0+_e281*40));
                    d_1 = (_e284 - center_);
                    float2 _e287 = d_1;
                    float2 _e288 = d_1;
                    d_1 = (_e287 - (world * round((_e288 / world))));
                    float2 _e293 = d_1;
                    if (all((abs(_e293) <= (1.1).xx))) {
                        sz = ZeroValuefloat();
                        if ((kind >= FIRST_LIFE)) {
                            float _e306 = asfloat(genomes.Load(124+kind*224));
                            uint _e308 = j_2;
                            uint _e311 = asuint(parts.Load(36+_e308*40));
                            const uint _e312 = roleOf(_e311);
                            sz = (_e306 * (1.0 - (0.12 * float(_e312))));
                        } else {
                            if ((kind == FRAMBOID)) {
                                sz = 1.0352942;
                            } else {
                                uint _e323 = j_2;
                                uint _e326 = asuint(parts.Load(28+_e323*40));
                                const float _e329 = renderHash((_e326 + 77u));
                                sz = (((0.2 * (0.8 + (0.4 * _e329))) * 0.88) / 0.085);
                            }
                        }
                        uint _e340 = j_2;
                        float2 _e341 = d_1;
                        float _e342 = sz;
                        nearAdd(_e340, _e341, _e342, false);
                    }
                }
            }
        }
    }
    GroupMemoryBarrierWithGroupSync();
    if ((l == 0u)) {
        uint _e354; InterlockedOr(nearCount, 0, _e354);
        nearUniform = min(_e354, NEAR_N);
    }
    GroupMemoryBarrierWithGroupSync();
    uint _e358 = nearUniform;
    GroupMemoryBarrierWithGroupSync();
    bool binned = (_e358 > NEAR_FEW);
    uint binClearN = ((_e358 > 0u) ? (binned ? NEAR_EDGES : 2u) : 0u);
    b = l;
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_4) {
            uint _e375 = b;
            b = (_e375 + 64u);
        }
        loop_init_4 = false;
        uint _e369 = b;
        if ((_e369 < binClearN)) {
        } else {
            break;
        }
        {
            uint _e372 = b;
            { uint dummy_4 = 0; InterlockedExchange(binAt[min(uint(_e372), 324u)], 0u, dummy_4); }
        }
    }
    GroupMemoryBarrierWithGroupSync();
    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e399 = t;
            t = (_e399 + 1u);
        }
        loop_init_5 = false;
        uint _e381 = t;
        if ((_e381 < 16u)) {
        } else {
            break;
        }
        {
            uint _e384 = t;
            uint e_2 = (l + (_e384 * 64u));
            if ((e_2 < _e358)) {
                uint _e389 = t;
                const uint _e393 = nearBinOf(e_2);
                uint _e397; InterlockedAdd(binAt[min(uint((binned ? _e393 : 0u)), 324u)], 1u, _e397);
                rank[min(uint(_e389), 15u)] = _e397;
            }
        }
    }
    GroupMemoryBarrierWithGroupSync();
    if ((l == 0u)) {
        uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
        bool loop_init_6 = true;
        while(true) {
            if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
            loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
            if (!loop_init_6) {
                uint _e420 = b_1;
                b_1 = (_e420 + 1u);
            }
            loop_init_6 = false;
            uint _e407 = b_1;
            if ((_e407 < binClearN)) {
            } else {
                break;
            }
            {
                uint _e410 = b_1;
                uint c_12; InterlockedOr(binAt[min(uint(_e410), 324u)], 0, c_12);
                uint _e414 = b_1;
                uint _e416 = at;
                { uint dummy_5 = 0; InterlockedExchange(binAt[min(uint(_e414), 324u)], _e416, dummy_5); }
                uint _e417 = at;
                at = (_e417 + c_12);
            }
        }
    }
    GroupMemoryBarrierWithGroupSync();
    uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
    bool loop_init_7 = true;
    while(true) {
        if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
        loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
        if (!loop_init_7) {
            uint _e445 = t_1;
            t_1 = (_e445 + 1u);
        }
        loop_init_7 = false;
        uint _e424 = t_1;
        if ((_e424 < 16u)) {
        } else {
            break;
        }
        {
            uint _e427 = t_1;
            uint e_3 = (l + (_e427 * 64u));
            if ((e_3 < _e358)) {
                const uint _e435 = nearBinOf(e_3);
                uint _e438; InterlockedOr(binAt[min(uint((binned ? _e435 : 0u)), 324u)], 0, _e438);
                uint _e439 = t_1;
                uint _e441 = rank[min(uint(_e439), 15u)];
                nearSorted[min(uint((_e438 + _e441)), 1023u)] = e_3;
            }
        }
    }
    GroupMemoryBarrierWithGroupSync();
    uint _e448; InterlockedOr(nearMaxSize, 0, _e448);
    float maxSize = (float(_e448) / 128.0);
    if (search) {
        local_8 = (_e152 <= 1536u);
    } else {
        local_8 = false;
    }
    bool listed = local_8;
    o = l;
    uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
    bool loop_init_8 = true;
    while(true) {
        if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
        loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
        if (!loop_init_8) {
            uint _e2890 = o;
            o = (_e2890 + 64u);
        }
        loop_init_8 = false;
        uint _e459 = o;
        if ((_e459 < (listed ? _e152 : (_e2.y - _e2.x)))) {
        } else {
            break;
        }
        {
            uint _e466 = o;
            i = (_e2.x + _e466);
            if (listed) {
                uint _e470 = o;
                uint _e476 = ownMore[min(uint(min((_e470 - NEAR_N), 511u)), 511u)];
                uint _e478 = o;
                uint _e482 = nearKey[min(uint(min(_e478, 1023u)), 1023u)];
                uint _e485 = o;
                i = ((_e485 < NEAR_N) ? (_e482 >> 9u) : _e476);
            }
            uint _e490 = i;
            Particle p_1 = ConstructParticle(asfloat(parts.Load2(_e490*40+0)), asfloat(parts.Load2(_e490*40+8)), asuint(parts.Load(_e490*40+16)), asfloat(parts.Load(_e490*40+20)), asfloat(parts.Load(_e490*40+24)), asuint(parts.Load(_e490*40+28)), asuint(parts.Load(_e490*40+32)), asuint(parts.Load(_e490*40+36)));
            if ((p_1.kind < FIRST_LIFE)) {
                continue;
            }
            const float _e496 = drawnSize(p_1);
            pd = (p_1.pos - center_);
            float2 _e500 = pd;
            float2 _e501 = pd;
            pd = (_e500 - (world * round((_e501 / world))));
            best = ZeroValuearray6_uint_();
            key = ZeroValuearray6_float_();
            c = 0u;
            uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
            bool loop_init_9 = true;
            while(true) {
                if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
                loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
                if (!loop_init_9) {
                    uint _e522 = c;
                    c = (_e522 + 1u);
                }
                loop_init_9 = false;
                uint _e512 = c;
                if ((_e512 < TOUCH_N)) {
                } else {
                    break;
                }
                {
                    uint _e515 = c;
                    best[min(uint(_e515), 5u)] = NONE;
                    uint _e518 = c;
                    key[min(uint(_e518), 5u)] = 1.0;
                }
            }
            float reach = (0.1105 * (_e496 + maxSize));
            uint _e530 = views.grid.z;
            float now_1 = asfloat(_e530);
            const uint _e533 = recordSlot(p_1.id, now_1);
            uint _e537 = asuint(sway.Load(0+_e533*120));
            bool mine = (_e537 == p_1.id);
            if (mine) {
                float _e543 = asfloat(sway.Load(12+_e533*120));
                local_9 = (_e543 == now_1);
            } else {
                local_9 = false;
            }
            bool _e546 = local_9;
            if (_e546) {
                continue;
            }
            float2 _e549 = pd;
            const int2 _e550 = nearBin(_e549);
            int2 home = (binned ? _e550 : (int(0)).xx);
            prevT = ZeroValuearray6_uint_();
            if (!(search)) {
                local_10 = mine;
            } else {
                local_10 = false;
            }
            bool _e558 = local_10;
            steady = _e558;
            sawNone = false;
            c_1 = 0u;
            uint2 loop_bound_10 = uint2(4294967295u, 4294967295u);
            bool loop_init_10 = true;
            while(true) {
                if (all(loop_bound_10 == uint2(0u, 0u))) { break; }
                loop_bound_10 -= uint2(loop_bound_10.y == 0u, 1u);
                if (!loop_init_10) {
                    uint _e602 = c_1;
                    c_1 = (_e602 + 1u);
                }
                loop_init_10 = false;
                uint _e564 = c_1;
                if ((_e564 < TOUCH_N)) {
                } else {
                    break;
                }
                {
                    uint _e571 = c_1;
                    uint _e574 = asuint(touch.Load(((_e533 * TOUCH_N) + _e571)*4));
                    uint t_4 = (mine ? _e574 : NONE);
                    uint _e576 = c_1;
                    prevT[min(uint(_e576), 5u)] = t_4;
                    if ((t_4 == NONE)) {
                        sawNone = true;
                    } else {
                        bool _e581 = sawNone;
                        if (!(_e581)) {
                            local_11 = ((t_4 & TOUCH_LEAVING) != 0u);
                        } else {
                            local_11 = true;
                        }
                        bool _e590 = local_11;
                        if (!(_e590)) {
                            local_12 = ((t_4 >> 28u) < TOUCH_AGE_MAX);
                        } else {
                            local_12 = true;
                        }
                        bool _e599 = local_12;
                        if (_e599) {
                            steady = false;
                        }
                    }
                }
            }
            if (!(search)) {
                c_2 = 0u;
                uint2 loop_bound_11 = uint2(4294967295u, 4294967295u);
                bool loop_init_11 = true;
                while(true) {
                    if (all(loop_bound_11 == uint2(0u, 0u))) { break; }
                    loop_bound_11 -= uint2(loop_bound_11.y == 0u, 1u);
                    if (!loop_init_11) {
                        uint _e631 = c_2;
                        c_2 = (_e631 + 1u);
                    }
                    loop_init_11 = false;
                    uint _e607 = c_2;
                    if ((_e607 < TOUCH_N)) {
                    } else {
                        break;
                    }
                    {
                        uint _e610 = c_2;
                        uint t_5 = prevT[min(uint(_e610), 5u)];
                        uint _e613 = c_2;
                        if (!((t_5 == NONE))) {
                            local_13 = ((t_5 & TOUCH_LEAVING) != 0u);
                        } else {
                            local_13 = true;
                        }
                        bool _e628 = local_13;
                        best[min(uint(_e613), 5u)] = (_e628 ? NONE : (t_5 & TOUCH_IDX));
                    }
                }
            }
            ring = int(0);
            uint2 loop_bound_12 = uint2(4294967295u, 4294967295u);
            bool loop_init_12 = true;
            while(true) {
                if (all(loop_bound_12 == uint2(0u, 0u))) { break; }
                loop_bound_12 -= uint2(loop_bound_12.y == 0u, 1u);
                if (!loop_init_12) {
                    int _e865 = ring;
                    ring = asint(asuint(_e865) + asuint(int(1)));
                }
                loop_init_12 = false;
                int _e635 = ring;
                if ((_e635 < (search ? (binned ? int(18) : int(1)) : int(0)))) {
                } else {
                    break;
                }
                {
                    int _e642 = ring;
                    float _e649 = key[5];
                    if (((float(asint(asuint(_e642) - asuint(int(1)))) * 0.125) >= (min((_e649 / 0.85), 1.0) * reach))) {
                        break;
                    }
                    int _e656 = ring;
                    dy = naga_neg(_e656);
                    uint2 loop_bound_13 = uint2(4294967295u, 4294967295u);
                    bool loop_init_13 = true;
                    while(true) {
                        if (all(loop_bound_13 == uint2(0u, 0u))) { break; }
                        loop_bound_13 -= uint2(loop_bound_13.y == 0u, 1u);
                        if (!loop_init_13) {
                            int _e862 = dy;
                            dy = asint(asuint(_e862) + asuint(int(1)));
                        }
                        loop_init_13 = false;
                        int _e659 = dy;
                        int _e660 = ring;
                        if ((_e659 <= _e660)) {
                        } else {
                            break;
                        }
                        {
                            int _e663 = dy;
                            int y_1 = asint(asuint(home.y) + asuint(_e663));
                            if (!((y_1 < int(0)))) {
                                local_14 = (y_1 >= int(18));
                            } else {
                                local_14 = true;
                            }
                            bool _e673 = local_14;
                            if (_e673) {
                                continue;
                            }
                            int _e674 = ring;
                            int _e677 = dy;
                            int _e679 = ring;
                            int step_ = ((naga_abs(_e677) == _e679) ? int(1) : asint(asuint(int(2)) * asuint(_e674)));
                            int _e683 = ring;
                            dx = naga_neg(_e683);
                            uint2 loop_bound_14 = uint2(4294967295u, 4294967295u);
                            bool loop_init_14 = true;
                            while(true) {
                                if (all(loop_bound_14 == uint2(0u, 0u))) { break; }
                                loop_bound_14 -= uint2(loop_bound_14.y == 0u, 1u);
                                if (!loop_init_14) {
                                    int _e859 = dx;
                                    dx = asint(asuint(_e859) + asuint(step_));
                                }
                                loop_init_14 = false;
                                int _e686 = dx;
                                int _e687 = ring;
                                if ((_e686 <= _e687)) {
                                } else {
                                    break;
                                }
                                {
                                    int _e690 = dx;
                                    int x_1 = asint(asuint(home.x) + asuint(_e690));
                                    if (!((x_1 < int(0)))) {
                                        local_15 = (x_1 >= int(18));
                                    } else {
                                        local_15 = true;
                                    }
                                    bool _e700 = local_15;
                                    if (_e700) {
                                        continue;
                                    }
                                    float2 lo = ((float2(float(x_1), float(y_1)) * 0.125) - (1.125).xx);
                                    if (binned) {
                                        float2 _e711 = pd;
                                        float2 _e712 = pd;
                                        float _e720 = key[5];
                                        local_16 = (length((_e711 - clamp(_e712, lo, (lo + (0.125).xx)))) >= (min((_e720 / 0.85), 1.0) * reach));
                                    } else {
                                        local_16 = false;
                                    }
                                    bool _e728 = local_16;
                                    if (_e728) {
                                        continue;
                                    }
                                    uint b_3 = uint(asint(asuint(asint(asuint(y_1) * asuint(int(18)))) + asuint(x_1)));
                                    uint _e735; InterlockedOr(binAt[min(uint(b_3), 324u)], 0, _e735);
                                    s = _e735;
                                    uint2 loop_bound_15 = uint2(4294967295u, 4294967295u);
                                    bool loop_init_15 = true;
                                    while(true) {
                                        if (all(loop_bound_15 == uint2(0u, 0u))) { break; }
                                        loop_bound_15 -= uint2(loop_bound_15.y == 0u, 1u);
                                        if (!loop_init_15) {
                                            uint _e857 = s;
                                            s = (_e857 + 1u);
                                        }
                                        loop_init_15 = false;
                                        uint _e737 = s;
                                        uint _e742; InterlockedOr(binAt[min(uint((b_3 + 1u)), 324u)], 0, _e742);
                                        if ((_e737 < _e742)) {
                                        } else {
                                            break;
                                        }
                                        {
                                            uint _e745 = s;
                                            uint e_4 = nearSorted[min(uint(_e745), 1023u)];
                                            uint _e750 = nearKey[min(uint(e_4), 1023u)];
                                            uint j_4 = (_e750 >> 9u);
                                            uint _e753 = i;
                                            if ((j_4 == _e753)) {
                                                continue;
                                            }
                                            uint _e757 = nearPos[min(uint(e_4), 1023u)];
                                            float2 _e761 = pd;
                                            float2 d_8 = (((float2(int2(_e757 << 16, _e757) >> 16) / 32767.0) * 2.0) - _e761);
                                            uint _e766 = nearKey[min(uint(e_4), 1023u)];
                                            k_1 = (length(d_8) / (0.1105 * (_e496 + (float((_e766 & 511u)) / 128.0))));
                                            float _e777 = k_1;
                                            if ((_e777 >= 1.0)) {
                                                continue;
                                            }
                                            uint _e781 = prevT[0];
                                            uint _e783 = prevT[1];
                                            uint _e785 = prevT[2];
                                            if (!(any(((uint3(_e781, _e783, _e785) & (134217727u).xxx) == (j_4).xxx)))) {
                                                uint _e797 = prevT[3];
                                                uint _e799 = prevT[4];
                                                uint _e801 = prevT[5];
                                                local_17 = any(((uint3(_e797, _e799, _e801) & (134217727u).xxx) == (j_4).xxx));
                                            } else {
                                                local_17 = true;
                                            }
                                            bool _e810 = local_17;
                                            if (_e810) {
                                                float _e811 = k_1;
                                                k_1 = (_e811 * 0.85);
                                            }
                                            float _e814 = k_1;
                                            float _e816 = key[5];
                                            if ((_e814 >= _e816)) {
                                                continue;
                                            }
                                            c_3 = 5u;
                                            uint2 loop_bound_16 = uint2(4294967295u, 4294967295u);
                                            bool loop_init_16 = true;
                                            while(true) {
                                                if (all(loop_bound_16 == uint2(0u, 0u))) { break; }
                                                loop_bound_16 -= uint2(loop_bound_16.y == 0u, 1u);
                                                if (!loop_init_16) {
                                                    uint _e849 = c_3;
                                                    c_3 = (_e849 - 1u);
                                                }
                                                loop_init_16 = false;
                                                uint _e820 = c_3;
                                                if ((_e820 > 0u)) {
                                                    uint _e825 = c_3;
                                                    float _e829 = key[min(uint((_e825 - 1u)), 5u)];
                                                    float _e830 = k_1;
                                                    local_18 = (_e829 > _e830);
                                                } else {
                                                    local_18 = false;
                                                }
                                                bool _e833 = local_18;
                                                if (_e833) {
                                                } else {
                                                    break;
                                                }
                                                {
                                                    uint _e834 = c_3;
                                                    uint _e836 = c_3;
                                                    float _e840 = key[min(uint((_e836 - 1u)), 5u)];
                                                    key[min(uint(_e834), 5u)] = _e840;
                                                    uint _e841 = c_3;
                                                    uint _e843 = c_3;
                                                    uint _e847 = best[min(uint((_e843 - 1u)), 5u)];
                                                    best[min(uint(_e841), 5u)] = _e847;
                                                }
                                            }
                                            uint _e851 = c_3;
                                            float _e853 = k_1;
                                            key[min(uint(_e851), 5u)] = _e853;
                                            uint _e854 = c_3;
                                            best[min(uint(_e854), 5u)] = j_4;
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            bool _e867 = steady;
            if (!(_e867)) {
                cand = ZeroValuearray12_uint_();
                candA = ZeroValuearray12_uint_();
                nc = 0u;
                c_4 = 0u;
                uint2 loop_bound_17 = uint2(4294967295u, 4294967295u);
                bool loop_init_17 = true;
                while(true) {
                    if (all(loop_bound_17 == uint2(0u, 0u))) { break; }
                    loop_bound_17 -= uint2(loop_bound_17.y == 0u, 1u);
                    if (!loop_init_17) {
                        uint _e934 = c_4;
                        c_4 = (_e934 + 1u);
                    }
                    loop_init_17 = false;
                    uint _e877 = c_4;
                    if ((_e877 < TOUCH_N)) {
                    } else {
                        break;
                    }
                    {
                        uint _e880 = c_4;
                        uint _e882 = best[min(uint(_e880), 5u)];
                        if ((_e882 == NONE)) {
                            continue;
                        }
                        age = (mine ? 0u : TOUCH_AGE_MAX);
                        q = 0u;
                        uint2 loop_bound_18 = uint2(4294967295u, 4294967295u);
                        bool loop_init_18 = true;
                        while(true) {
                            if (all(loop_bound_18 == uint2(0u, 0u))) { break; }
                            loop_bound_18 -= uint2(loop_bound_18.y == 0u, 1u);
                            if (!loop_init_18) {
                                uint _e916 = q;
                                q = (_e916 + 1u);
                            }
                            loop_init_18 = false;
                            uint _e891 = q;
                            if ((_e891 < TOUCH_N)) {
                            } else {
                                break;
                            }
                            {
                                uint _e894 = q;
                                uint pt = prevT[min(uint(_e894), 5u)];
                                if ((pt != NONE)) {
                                    uint _e903 = c_4;
                                    uint _e905 = best[min(uint(_e903), 5u)];
                                    local_19 = ((pt & TOUCH_IDX) == _e905);
                                } else {
                                    local_19 = false;
                                }
                                bool _e908 = local_19;
                                if (_e908) {
                                    age = min(((pt >> 28u) + 1u), TOUCH_AGE_MAX);
                                }
                            }
                        }
                        uint _e918 = nc;
                        uint _e920 = c_4;
                        uint _e922 = best[min(uint(_e920), 5u)];
                        cand[min(uint(_e918), 11u)] = _e922;
                        uint _e923 = nc;
                        uint _e925 = age;
                        candA[min(uint(_e923), 11u)] = ((_e925 * 2u) + 1u);
                        uint _e931 = nc;
                        nc = (_e931 + 1u);
                    }
                }
                q_1 = 0u;
                uint2 loop_bound_19 = uint2(4294967295u, 4294967295u);
                bool loop_init_19 = true;
                while(true) {
                    if (all(loop_bound_19 == uint2(0u, 0u))) { break; }
                    loop_bound_19 -= uint2(loop_bound_19.y == 0u, 1u);
                    if (!loop_init_19) {
                        uint _e1000 = q_1;
                        q_1 = (_e1000 + 1u);
                    }
                    loop_init_19 = false;
                    uint _e938 = q_1;
                    if ((_e938 < TOUCH_N)) {
                    } else {
                        break;
                    }
                    {
                        uint _e941 = q_1;
                        uint pt_1 = prevT[min(uint(_e941), 5u)];
                        uint pi = (pt_1 & TOUCH_IDX);
                        uint pa = (pt_1 >> 28u);
                        if (!((pt_1 == NONE))) {
                            local_20 = (pa <= 1u);
                        } else {
                            local_20 = true;
                        }
                        bool _e956 = local_20;
                        if (!(_e956)) {
                            local_21 = (pi >= ((NagaBufferLength(parts) - 0) / 40));
                        } else {
                            local_21 = true;
                        }
                        bool _e964 = local_21;
                        if (_e964) {
                            continue;
                        }
                        kept = false;
                        c_5 = 0u;
                        uint2 loop_bound_20 = uint2(4294967295u, 4294967295u);
                        bool loop_init_20 = true;
                        while(true) {
                            if (all(loop_bound_20 == uint2(0u, 0u))) { break; }
                            loop_bound_20 -= uint2(loop_bound_20.y == 0u, 1u);
                            if (!loop_init_20) {
                                uint _e983 = c_5;
                                c_5 = (_e983 + 1u);
                            }
                            loop_init_20 = false;
                            uint _e969 = c_5;
                            if ((_e969 < TOUCH_N)) {
                            } else {
                                break;
                            }
                            {
                                bool _e972 = kept;
                                if (!(_e972)) {
                                    uint _e976 = c_5;
                                    uint _e978 = best[min(uint(_e976), 5u)];
                                    local_22 = (_e978 == pi);
                                } else {
                                    local_22 = true;
                                }
                                bool _e981 = local_22;
                                kept = _e981;
                            }
                        }
                        bool _e985 = kept;
                        if (_e985) {
                            continue;
                        }
                        uint _e986 = nc;
                        cand[min(uint(_e986), 11u)] = (pi | TOUCH_LEAVING);
                        uint _e990 = nc;
                        candA[min(uint(_e990), 11u)] = ((pa - 1u) * 2u);
                        uint _e997 = nc;
                        nc = (_e997 + 1u);
                    }
                }
                c_6 = 0u;
                uint2 loop_bound_21 = uint2(4294967295u, 4294967295u);
                bool loop_init_21 = true;
                while(true) {
                    if (all(loop_bound_21 == uint2(0u, 0u))) { break; }
                    loop_bound_21 -= uint2(loop_bound_21.y == 0u, 1u);
                    if (!loop_init_21) {
                        uint _e1072 = c_6;
                        c_6 = (_e1072 + 1u);
                    }
                    loop_init_21 = false;
                    uint _e1004 = c_6;
                    if ((_e1004 < TOUCH_N)) {
                    } else {
                        break;
                    }
                    {
                        bi = 12u;
                        ba = 0u;
                        e = 0u;
                        uint2 loop_bound_22 = uint2(4294967295u, 4294967295u);
                        bool loop_init_22 = true;
                        while(true) {
                            if (all(loop_bound_22 == uint2(0u, 0u))) { break; }
                            loop_bound_22 -= uint2(loop_bound_22.y == 0u, 1u);
                            if (!loop_init_22) {
                                uint _e1043 = e;
                                e = (_e1043 + 1u);
                            }
                            loop_init_22 = false;
                            uint _e1013 = e;
                            uint _e1014 = nc;
                            if ((_e1013 < _e1014)) {
                            } else {
                                break;
                            }
                            {
                                uint _e1016 = e;
                                uint _e1018 = cand[min(uint(_e1016), 11u)];
                                if ((_e1018 != NONE)) {
                                    uint _e1023 = bi;
                                    if (!((_e1023 == 12u))) {
                                        uint _e1029 = e;
                                        uint _e1031 = candA[min(uint(_e1029), 11u)];
                                        uint _e1032 = ba;
                                        local_24 = (_e1031 > _e1032);
                                    } else {
                                        local_24 = true;
                                    }
                                    bool _e1035 = local_24;
                                    local_23 = _e1035;
                                } else {
                                    local_23 = false;
                                }
                                bool _e1037 = local_23;
                                if (_e1037) {
                                    uint _e1038 = e;
                                    bi = _e1038;
                                    uint _e1039 = e;
                                    uint _e1041 = candA[min(uint(_e1039), 11u)];
                                    ba = _e1041;
                                }
                            }
                        }
                        t_2 = NONE;
                        uint _e1047 = bi;
                        if ((_e1047 < 12u)) {
                            uint _e1050 = bi;
                            uint _e1052 = cand[min(uint(_e1050), 11u)];
                            uint _e1053 = bi;
                            uint _e1055 = candA[min(uint(_e1053), 11u)];
                            t_2 = (_e1052 | ((_e1055 >> 1u) << 28u));
                            uint _e1061 = bi;
                            cand[min(uint(_e1061), 11u)] = NONE;
                        }
                        uint _e1067 = c_6;
                        uint _e1070 = t_2;
                        touch.Store(((_e533 * TOUCH_N) + _e1067)*4, asuint(_e1070));
                    }
                }
            }
            uint _e1077 = views.grid.w;
            float simNow = asfloat(_e1077);
            float radius = (0.085 * _e496);
            float _e1085 = asfloat(sway.Load(12+_e533*120));
            dt = (now_1 - _e1085);
            float _e1088 = dt;
            if ((_e1088 < 0.0)) {
                float _e1091 = dt;
                dt = (_e1091 + 4096.0);
            }
            bend = (0.0).xx;
            bend2_ = (0.0).xx;
            squash = (0.0).xx;
            rate = (0.0).xx;
            pear = (0.0).xx;
            pearV = (0.0).xx;
            visOff = (0.0).xx;
            visVel = (0.0).xx;
            vel = p_1.vel;
            rawVel = p_1.vel;
            float2 _e1122 = vel;
            float2 _e1123 = vel;
            face = (_e1122 / (max(length(_e1123), 1e-6)).xx);
            float2 _e1130 = vel;
            float2 _e1131 = vel;
            if ((dot(_e1130, _e1131) < 1e-12)) {
                const float _e1136 = renderHash(p_1.id);
                float a_3 = (_e1136 * 6.2831855);
                face = float2(cos(a_3), sin(a_3));
            }
            faceOmega = 0.0;
            float2 _e1144 = vel;
            paceEased = (1.0 - exp((-((length(_e1144) / max(radius, 0.0001))) * 0.25)));
            mealCol = 0u;
            actInfo = 0u;
            actAge = 0.0;
            actDur = 0.0;
            actTarget = (0.0).xx;
            uint _e1168 = i;
            uint4 it = asuint(intent.Load4(_e1168*16));
            bool birth = ((it.x & 3u) == 2u);
            pack = (birth ? 0.0 : asfloat(it.y));
            if (!((it.z != NONE))) {
                local_25 = (it.w != NONE);
            } else {
                local_25 = true;
            }
            bool bonded = local_25;
            float _e1193 = asfloat(genomes.Load(180+p_1.kind*224));
            float _e1201 = asfloat(genomes.Load(152+p_1.kind*224));
            float compliance = clamp(((1.0 - (0.72 * min(_e1193, 1.0))) - (0.22 * clamp(_e1201, 0.0, 1.0))), 0.18, 1.15);
            uint _e1212 = asuint(sway.Load(0+_e533*120));
            if ((_e1212 == p_1.id)) {
                float _e1217 = dt;
                local_26 = (_e1217 < 0.5);
            } else {
                local_26 = false;
            }
            bool _e1221 = local_26;
            if (_e1221) {
                uint _e1223 = asuint(sway.Load(92+_e533*120));
                mealCol = _e1223;
                uint _e1225 = asuint(sway.Load(96+_e533*120));
                actInfo = _e1225;
                uint _e1227 = asuint(sway.Load(100+_e533*120));
                float2 aT = float2(f16tof32(_e1227), f16tof32((_e1227) >> 16));
                actAge = aT.x;
                actDur = aT.y;
                float2 _e1232 = asfloat(sway.Load2(104+_e533*120));
                actTarget = _e1232;
                uint _e1234 = asuint(sway.Load(8+_e533*120));
                bend = float2(f16tof32(_e1234), f16tof32((_e1234) >> 16));
                uint _e1237 = asuint(sway.Load(72+_e533*120));
                bend2_ = float2(f16tof32(_e1237), f16tof32((_e1237) >> 16));
                uint _e1240 = asuint(sway.Load(16+_e533*120));
                squash = float2(f16tof32(_e1240), f16tof32((_e1240) >> 16));
                uint _e1243 = asuint(sway.Load(20+_e533*120));
                rate = float2(f16tof32(_e1243), f16tof32((_e1243) >> 16));
                uint _e1246 = asuint(sway.Load(76+_e533*120));
                pear = float2(f16tof32(_e1246), f16tof32((_e1246) >> 16));
                uint _e1249 = asuint(sway.Load(80+_e533*120));
                pearV = float2(f16tof32(_e1249), f16tof32((_e1249) >> 16));
                uint _e1252 = asuint(sway.Load(84+_e533*120));
                visOff = float2(f16tof32(_e1252), f16tof32((_e1252) >> 16));
                uint _e1255 = asuint(sway.Load(88+_e533*120));
                visVel = float2(f16tof32(_e1255), f16tof32((_e1255) >> 16));
                uint _e1258 = asuint(sway.Load(24+_e533*120));
                face = float2(f16tof32(_e1258), f16tof32((_e1258) >> 16));
                uint _e1261 = asuint(sway.Load(68+_e533*120));
                float2 fw = float2(f16tof32(_e1261), f16tof32((_e1261) >> 16));
                faceOmega = fw.x;
                paceEased = fw.y;
                float _e1265 = dt;
                uint _e1270 = views.count[0].z;
                float dtA = min((_e1265 * min(asfloat(_e1270), 1.0)), 0.5);
                if ((dtA > 0.0)) {
                    float _e1280 = asfloat(sway.Load(28+_e533*120));
                    float _e1281 = pack;
                    float _e1290 = asfloat(sway.Load(28+_e533*120));
                    pack = (birth ? _e1290 : lerp(_e1280, _e1281, (1.0 - exp((-(dtA) / 0.3)))));
                    uint _e1293 = asuint(sway.Load(4+_e533*120));
                    float2 prev = float2(f16tof32(_e1293), f16tof32((_e1293) >> 16));
                    uint _e1296 = asuint(sway.Load(64+_e533*120));
                    float2 prevRaw = float2(f16tof32(_e1296), f16tof32((_e1296) >> 16));
                    float _e1301 = dt;
                    vel = lerp(prev, p_1.vel, (1.0 - exp(-(min((dtA / 0.065), (_e1301 / 0.15))))));
                    float2 _e1310 = vel;
                    float speed = length(_e1310);
                    float speedR = (speed / max(radius, 0.0001));
                    float targetPace = (1.0 - exp((-(speedR) * 0.25)));
                    float _e1321 = paceEased;
                    paceEased = lerp(_e1321, targetPace, (1.0 - exp((-(dtA) / 0.11))));
                    float _e1330 = face.y;
                    float _e1332 = face.x;
                    const float _e1333 = atan2z(_e1330, _e1332);
                    float _e1335 = vel.y;
                    float _e1337 = vel.x;
                    const float _e1338 = atan2z(_e1335, _e1337);
                    aimAng = _e1338;
                    turnDrive = smoothstep(0.15, 1.4, speedR);
                    uint _e1344 = actInfo;
                    uint aMode = (_e1344 & 15u);
                    if ((aMode >= 1u)) {
                        local_27 = (aMode <= 4u);
                    } else {
                        local_27 = false;
                    }
                    bool _e1354 = local_27;
                    if (_e1354) {
                        float _e1357 = actDur;
                        local_28 = (_e1357 > 0.01);
                    } else {
                        local_28 = false;
                    }
                    bool _e1361 = local_28;
                    if (_e1361) {
                        float _e1364 = actAge;
                        float _e1365 = actDur;
                        local_29 = (_e1364 < (_e1365 * 0.72));
                    } else {
                        local_29 = false;
                    }
                    bool _e1370 = local_29;
                    if (_e1370) {
                        float2 _e1371 = actTarget;
                        dAct = (_e1371 - p_1.pos);
                        float2 _e1375 = dAct;
                        float2 _e1376 = dAct;
                        dAct = (_e1375 - (world * round((_e1376 / world))));
                        float2 _e1381 = dAct;
                        float dLen = length(_e1381);
                        if ((dLen > 0.0001)) {
                            local_30 = (dLen < ((4.5 * radius) + 0.5));
                        } else {
                            local_30 = false;
                        }
                        bool _e1393 = local_30;
                        if (_e1393) {
                            float _e1395 = dAct.y;
                            float _e1397 = dAct.x;
                            const float _e1398 = atan2z(_e1395, _e1397);
                            aimAng = _e1398;
                            float _e1399 = turnDrive;
                            turnDrive = max(_e1399, 0.92);
                        }
                    }
                    float _e1402 = turnDrive;
                    float angK = lerp(18.0, 140.0, _e1402);
                    float angC = (1.56 * sqrt(angK));
                    float2 dvRaw = ((p_1.vel - prevRaw) / (max(radius, 0.0001)).xx);
                    float2 _e1415 = vel;
                    float2 dvSmooth = ((_e1415 - prev) / ((dtA * max(radius, 0.0001))).xx);
                    float _e1422 = pack;
                    float rawShare = (0.45 * (1.0 - smoothstep(0.15, 0.45, _e1422)));
                    float2 dv = ((dvSmooth * (1.0 - rawShare)) + ((dvRaw / (max(dtA, 0.012)).xx) * rawShare));
                    float knock = length(dv);
                    const float _e1442 = atan2z(dv.y, dv.x);
                    float axis2_ = (2.0 * _e1442);
                    float2 push = (((0.28 * compliance) * (1.0 - exp((-(knock) / 48.0)))) * float2(cos(axis2_), sin(axis2_)));
                    float2 _e1458 = face;
                    float _e1461 = face.y;
                    float _e1464 = face.x;
                    float2 dvLocal = float2(dot(dv, _e1458), dot(dv, float2(-(_e1461), _e1464)));
                    float2 pearPush = (((0.24 * compliance) * (1.0 - exp((-(knock) / 55.0)))) * (dvLocal / (max(knock, 0.0001)).xx));
                    float2 _e1482 = vel;
                    float2 dvWorld = lerp((prev - _e1482), (prevRaw - p_1.vel), (rawShare / 0.45));
                    float freeK = (bonded ? 0.15 : 1.0);
                    float kick = clamp(length(dvWorld), 0.0, ((3.0 * radius) / max(dtA, 0.016)));
                    if ((kick > 0.0001)) {
                        local_31 = (freeK > 0.0);
                    } else {
                        local_31 = false;
                    }
                    bool _e1507 = local_31;
                    if (_e1507) {
                        float2 _e1508 = visVel;
                        visVel = (_e1508 + ((dvWorld / (max(length(dvWorld), 1e-6)).xx) * ((kick * 0.24) * freeK)));
                    }
                    float subs = min(ceil((dtA * 30.0)), 15.0);
                    float hs = (dtA / subs);
                    ang = _e1333;
                    float velAng = aimAng;
                    float _e1527 = turnDrive;
                    float angDriveK = (angK * (0.04 + (0.96 * _e1527)));
                    float followScale = ((0.45 / max(speedR, 0.4)) * smoothstep(0.35, 1.8, speedR));
                    float vMax = ((0.28 * radius) * freeK);
                    uint _e1546 = asuint(genomes.Load(164+p_1.kind*224));
                    const float _e1548 = renderHash((p_1.id ^ _e1546));
                    float spFreq = (1.0 / lerp(0.78, 1.32, _e1548));
                    float spFreq2_ = (spFreq * spFreq);
                    float bendStiff = (lerp(72.0, 115.0, (1.0 - clamp(compliance, 0.0, 1.0))) * spFreq2_);
                    float squashStiff = (lerp(185.0, 320.0, (1.0 - clamp(compliance, 0.0, 1.0))) * spFreq2_);
                    float squashDamp = (lerp(5.8, 11.5, (1.0 - clamp(compliance, 0.0, 1.0))) * spFreq);
                    float pearStiff = (lerp(150.0, 260.0, (1.0 - clamp(compliance, 0.0, 1.0))) * spFreq2_);
                    float pearDamp = (lerp(6.8, 12.0, (1.0 - clamp(compliance, 0.0, 1.0))) * spFreq);
                    ks = 0.0;
                    uint2 loop_bound_23 = uint2(4294967295u, 4294967295u);
                    bool loop_init_23 = true;
                    while(true) {
                        if (all(loop_bound_23 == uint2(0u, 0u))) { break; }
                        loop_bound_23 -= uint2(loop_bound_23.y == 0u, 1u);
                        if (!loop_init_23) {
                            float _e1760 = ks;
                            ks = (_e1760 + 1.0);
                        }
                        loop_init_23 = false;
                        float _e1602 = ks;
                        if ((_e1602 < subs)) {
                        } else {
                            break;
                        }
                        {
                            float _e1604 = ang;
                            sw = (velAng - _e1604);
                            float _e1607 = sw;
                            float _e1608 = sw;
                            sw = (_e1607 - (6.2831855 * round((_e1608 / 6.2831855))));
                            float _e1615 = faceOmega;
                            float _e1616 = sw;
                            float _e1619 = faceOmega;
                            faceOmega = (_e1615 + ((((_e1616 * angDriveK) * spFreq2_) - ((_e1619 * angC) * spFreq)) * hs));
                            float _e1625 = faceOmega;
                            faceOmega = clamp(_e1625, -14.0, 14.0);
                            float _e1629 = ang;
                            float _e1630 = faceOmega;
                            ang = (_e1629 + (_e1630 * hs));
                            float _e1633 = faceOmega;
                            float follow = clamp((_e1633 * followScale), -0.55, 0.55);
                            float _e1639 = bend.y;
                            float _e1641 = bend.x;
                            float _e1645 = bend.y;
                            bend.y = (_e1639 + ((((follow - _e1641) * bendStiff) - (_e1645 * (5.2 * spFreq))) * hs));
                            float _e1654 = bend.x;
                            float _e1656 = bend.y;
                            bend.x = clamp((_e1654 + (_e1656 * hs)), -0.68, 0.68);
                            float _e1663 = bend2_.y;
                            float _e1665 = bend.x;
                            float _e1669 = bend2_.x;
                            float _e1675 = bend2_.y;
                            bend2_.y = (_e1663 + (((((_e1665 * 0.92) - _e1669) * (64.0 * spFreq2_)) - (_e1675 * (4.8 * spFreq))) * hs));
                            float _e1684 = bend2_.x;
                            float _e1686 = bend2_.y;
                            bend2_.x = clamp((_e1684 + (_e1686 * hs)), -0.68, 0.68);
                            float2 _e1692 = rate;
                            float2 _e1693 = squash;
                            float2 _e1696 = rate;
                            rate = (_e1692 + ((((push - _e1693) * squashStiff) - (_e1696 * squashDamp)) * hs));
                            float2 _e1701 = squash;
                            float2 _e1702 = rate;
                            squash = (_e1701 + (_e1702 * hs));
                            float2 _e1705 = squash;
                            float amount = length(_e1705);
                            if ((amount > 0.38)) {
                                float2 _e1709 = squash;
                                squash = (_e1709 * (0.38 / amount));
                            }
                            float2 _e1713 = pearV;
                            float2 _e1714 = pear;
                            float2 _e1717 = pearV;
                            pearV = (_e1713 + ((((pearPush - _e1714) * pearStiff) - (_e1717 * pearDamp)) * hs));
                            float2 _e1722 = pear;
                            float2 _e1723 = pearV;
                            pear = (_e1722 + (_e1723 * hs));
                            float2 _e1726 = pear;
                            float pAmt = length(_e1726);
                            if ((pAmt > 0.32)) {
                                float2 _e1730 = pear;
                                pear = (_e1730 * (0.32 / pAmt));
                            }
                            float2 _e1734 = visVel;
                            float2 _e1735 = visOff;
                            float2 _e1738 = visVel;
                            visVel = (_e1734 + (((-576.0 * _e1735) - (45.0 * _e1738)) * hs));
                            float2 _e1744 = visOff;
                            float2 _e1745 = visVel;
                            visOff = (_e1744 + (_e1745 * hs));
                            float2 _e1748 = visOff;
                            float vLen = length(_e1748);
                            if ((vLen > vMax)) {
                                local_32 = (vLen > 1e-6);
                            } else {
                                local_32 = false;
                            }
                            bool _e1756 = local_32;
                            if (_e1756) {
                                float2 _e1757 = visOff;
                                visOff = (_e1757 * (vMax / vLen));
                            }
                        }
                    }
                    float _e1763 = ang;
                    float _e1765 = ang;
                    face = float2(cos(_e1763), sin(_e1765));
                } else {
                    float _e1769 = asfloat(sway.Load(28+_e533*120));
                    pack = _e1769;
                    uint _e1771 = asuint(sway.Load(4+_e533*120));
                    vel = float2(f16tof32(_e1771), f16tof32((_e1771) >> 16));
                    uint _e1774 = asuint(sway.Load(64+_e533*120));
                    rawVel = float2(f16tof32(_e1774), f16tof32((_e1774) >> 16));
                }
            }
            uint _e1777 = asuint(sway.Load(0+_e533*120));
            bool same = (_e1777 == p_1.id);
            sdt = 1000.0;
            if (same) {
                float _e1783 = asfloat(sway.Load(36+_e533*120));
                sdt = (simNow - _e1783);
                float _e1785 = sdt;
                if ((_e1785 < -2048.0)) {
                    float _e1788 = sdt;
                    sdt = (_e1788 + 4096.0);
                }
                float _e1791 = sdt;
                sdt = max(_e1791, 0.0);
            }
            if (same) {
                float _e1796 = dt;
                local_33 = (_e1796 < 0.5);
            } else {
                local_33 = false;
            }
            bool recent = local_33;
            float _e1803 = asfloat(genomes.Load(88+p_1.kind*224));
            float full = (p_1.energy / max(_e1803, 0.01));
            uint cause = (p_1.info & 15u);
            const float _e1811 = birthDur(p_1.id);
            const float _e1813 = cellTempo(p_1.id);
            if (!((cause == 9u))) {
                local_34 = (cause == 8u);
            } else {
                local_34 = true;
            }
            bool _e1822 = local_34;
            if (_e1822) {
                local_35 = (p_1.age < _e1811);
            } else {
                local_35 = false;
            }
            bool _e1828 = local_35;
            born = _e1828;
            if ((cause == 8u)) {
                local_36 = (p_1.age < 2.5);
            } else {
                local_36 = false;
            }
            bool _e1838 = local_36;
            novel = _e1838;
            if (same) {
                bool _e1840 = born;
                if (_e1840) {
                    uint _e1844 = asuint(sway.Load(32+_e533*120));
                    local_37 = ((_e1844 & LOOK_BORN) != 0u);
                } else {
                    local_37 = false;
                }
                bool _e1850 = local_37;
                born = _e1850;
                uint _e1852 = asuint(sway.Load(32+_e533*120));
                if (((_e1852 & LOOK_NOVEL) != 0u)) {
                    local_38 = (p_1.age < 2.5);
                } else {
                    local_38 = false;
                }
                bool _e1863 = local_38;
                novel = _e1863;
            }
            fed = full;
            sleep = float((cause == CYST));
            ev = (99.0).xx;
            markSize = 0.0;
            biteAt = 0u;
            shift = (0.0).xx;
            seenE = p_1.energy;
            young = NONE;
            stranger = NONE;
            kinW = 0.0;
            c_7 = 0u;
            uint2 loop_bound_24 = uint2(4294967295u, 4294967295u);
            bool loop_init_24 = true;
            while(true) {
                if (all(loop_bound_24 == uint2(0u, 0u))) { break; }
                loop_bound_24 -= uint2(loop_bound_24.y == 0u, 1u);
                if (!loop_init_24) {
                    uint _e2009 = c_7;
                    c_7 = (_e2009 + 1u);
                }
                loop_init_24 = false;
                uint _e1889 = c_7;
                if ((_e1889 < TOUCH_N)) {
                } else {
                    break;
                }
                {
                    uint _e1892 = c_7;
                    uint j_5 = best[min(uint(_e1892), 5u)];
                    if ((j_5 == NONE)) {
                        break;
                    }
                    Particle q_5 = ConstructParticle(asfloat(parts.Load2(j_5*40+0)), asfloat(parts.Load2(j_5*40+8)), asuint(parts.Load(j_5*40+16)), asfloat(parts.Load(j_5*40+20)), asfloat(parts.Load(j_5*40+24)), asuint(parts.Load(j_5*40+28)), asuint(parts.Load(j_5*40+32)), asuint(parts.Load(j_5*40+36)));
                    if ((q_5.kind < FIRST_LIFE)) {
                        continue;
                    }
                    if ((q_5.kind == p_1.kind)) {
                        uint _e1906 = young;
                        if ((_e1906 == NONE)) {
                            local_39 = ((q_5.info & 15u) == 9u);
                        } else {
                            local_39 = false;
                        }
                        bool _e1917 = local_39;
                        if (_e1917) {
                            local_40 = (q_5.age < 0.25);
                        } else {
                            local_40 = false;
                        }
                        bool _e1924 = local_40;
                        if (_e1924) {
                            young = j_5;
                        }
                        d_2 = (q_5.pos - p_1.pos);
                        float2 _e1929 = d_2;
                        float2 _e1930 = d_2;
                        d_2 = (_e1929 - (world * round((_e1930 / world))));
                        float _e1936 = asfloat(genomes.Load(124+p_1.kind*224));
                        const uint _e1938 = roleOf(q_5.info);
                        float sq = (_e1936 * (1.0 - (0.12 * float(_e1938))));
                        float _e1945 = kinW;
                        float2 _e1946 = d_2;
                        kinW = (_e1945 + (1.0 - smoothstep(0.85, 1.2, (length(_e1946) / (0.085 * (_e496 + sq))))));
                    } else {
                        uint _e1962 = asuint(genomes.Load(164+p_1.kind*224));
                        uint _e1964 = asuint(genomes.Load(164+q_5.kind*224));
                        if (!((_e1962 == _e1964))) {
                            uint _e1970 = asuint(genomes.Load(160+p_1.kind*224));
                            uint _e1972 = asuint(genomes.Load(164+q_5.kind*224));
                            local_41 = (_e1970 == _e1972);
                        } else {
                            local_41 = true;
                        }
                        bool _e1975 = local_41;
                        if (!(_e1975)) {
                            uint _e1980 = asuint(genomes.Load(160+q_5.kind*224));
                            uint _e1982 = asuint(genomes.Load(164+p_1.kind*224));
                            local_42 = (_e1980 == _e1982);
                        } else {
                            local_42 = true;
                        }
                        bool _e1985 = local_42;
                        if (_e1985) {
                            uint _e1986 = young;
                            if ((_e1986 == NONE)) {
                                local_43 = ((q_5.info & 15u) == 9u);
                            } else {
                                local_43 = false;
                            }
                            bool _e1997 = local_43;
                            if (_e1997) {
                                local_44 = (q_5.age < 0.25);
                            } else {
                                local_44 = false;
                            }
                            bool _e2004 = local_44;
                            if (_e2004) {
                                young = j_5;
                            }
                        } else {
                            uint _e2005 = stranger;
                            if ((_e2005 == NONE)) {
                                stranger = j_5;
                            }
                        }
                    }
                }
            }
            if (same) {
                uint _e2012 = asuint(sway.Load(48+_e533*120));
                float2 e_5 = float2(f16tof32(_e2012), f16tof32((_e2012) >> 16));
                float _e2014 = sdt;
                ev = min((e_5 + (_e2014).xx), (99.0).xx);
                uint _e2021 = asuint(sway.Load(52+_e533*120));
                float2 sl = float2(f16tof32(_e2021), f16tof32((_e2021) >> 16));
                markSize = sl.y;
                uint _e2025 = asuint(sway.Load(32+_e533*120));
                biteAt = ((_e2025 >> 13u) & 255u);
                if (recent) {
                    uint _e2031 = asuint(sway.Load(40+_e533*120));
                    float2 f0_ = float2(f16tof32(_e2031), f16tof32((_e2031) >> 16));
                    float _e2034 = sdt;
                    fed = lerp(f0_.x, full, (1.0 - exp((-(_e2034) / 0.4))));
                    float _e2043 = sleep;
                    float _e2049 = sdt;
                    sleep = clamp((sl.x + ((clamp((_e2043 - sl.x), -1.0, 1.0) * _e2049) / (1.2 * _e1813))), 0.0, 1.0);
                    float dE = (p_1.energy - f0_.y);
                    if (!(search)) {
                        float _e2065 = asfloat(genomes.Load(88+p_1.kind*224));
                        local_45 = (dE >= -(min(0.3, (0.2 * _e2065))));
                    } else {
                        local_45 = true;
                    }
                    bool judge = local_45;
                    if (!(judge)) {
                        seenE = f0_.y;
                    }
                    float _e2076 = markSize;
                    float _e2077 = sdt;
                    markSize = max(0.0, (_e2076 - (_e2077 / (1.4 * _e1813))));
                    if (judge) {
                        local_46 = (dE < -0.3);
                    } else {
                        local_46 = false;
                    }
                    bool _e2089 = local_46;
                    if (_e2089) {
                        float _e2093 = asfloat(genomes.Load(152+p_1.kind*224));
                        local_47 = (_e2093 > 0.4);
                    } else {
                        local_47 = false;
                    }
                    bool _e2097 = local_47;
                    if (_e2097) {
                        uint _e2100 = young;
                        local_48 = (_e2100 == NONE);
                    } else {
                        local_48 = false;
                    }
                    bool _e2104 = local_48;
                    if (_e2104) {
                        uint _e2105 = biteAt;
                        float was = ((float(_e2105) / 256.0) * 6.2831855);
                        const float _e2112 = renderHash(p_1.id);
                        float _e2115 = markSize;
                        toward = ((_e2115 > 0.0) ? was : (_e2112 * 6.2831855));
                        uint _e2120 = stranger;
                        if ((_e2120 != NONE)) {
                            uint _e2124 = stranger;
                            float2 _e2127 = asfloat(parts.Load2(0+_e2124*40));
                            d_3 = (_e2127 - p_1.pos);
                            float2 _e2131 = d_3;
                            float2 _e2132 = d_3;
                            d_3 = (_e2131 - (world * round((_e2132 / world))));
                            float _e2138 = d_3.y;
                            float _e2140 = d_3.x;
                            const float _e2141 = atan2z(_e2138, _e2140);
                            toward = _e2141;
                        }
                        float bitten = clamp((-(dE) / 0.5), 0.5, 1.0);
                        float _e2151 = markSize;
                        float _e2153 = toward;
                        float _e2155 = toward;
                        float2 v_3 = ((float2(cos(was), sin(was)) * _e2151) + ((float2(cos(_e2153), sin(_e2155)) * 0.6) * bitten));
                        const float _e2164 = atan2z(v_3.y, v_3.x);
                        toward = _e2164;
                        float _e2165 = toward;
                        biteAt = (naga_f2u32((frac((_e2165 / 6.2831855)) * 256.0)) & 255u);
                        float2 _e2174 = rate;
                        float _e2175 = markSize;
                        float _e2180 = toward;
                        float _e2184 = toward;
                        rate = (_e2174 + ((5.0 * (1.0 - _e2175)) * float2(cos((2.0 * _e2180)), sin((2.0 * _e2184)))));
                        float _e2191 = markSize;
                        markSize = min(1.0, (_e2191 + (0.6 * bitten)));
                        ev.x = 0.0;
                    }
                    float _e2200 = asfloat(genomes.Load(88+p_1.kind*224));
                    if ((dE > max(0.2, (0.1 * _e2200)))) {
                        float _e2209 = asfloat(genomes.Load(152+p_1.kind*224));
                        local_49 = (_e2209 <= 0.4);
                    } else {
                        local_49 = false;
                    }
                    bool _e2213 = local_49;
                    if (_e2213) {
                        ev.y = 0.0;
                        float _e2217 = face.y;
                        float _e2219 = face.x;
                        const float _e2220 = atan2z(_e2217, _e2219);
                        float2 _e2221 = rate;
                        rate = (_e2221 - (6.0 * float2(cos((2.0 * _e2220)), sin((2.0 * _e2220)))));
                    }
                    if (judge) {
                        float _e2235 = asfloat(genomes.Load(88+p_1.kind*224));
                        local_50 = (dE < (-0.2 * _e2235));
                    } else {
                        local_50 = false;
                    }
                    bool _e2240 = local_50;
                    if (_e2240) {
                        uint _e2243 = young;
                        local_51 = (_e2243 != NONE);
                    } else {
                        local_51 = false;
                    }
                    bool _e2247 = local_51;
                    if (_e2247) {
                        bool _e2250 = born;
                        local_52 = !(_e2250);
                    } else {
                        local_52 = false;
                    }
                    bool _e2253 = local_52;
                    if (_e2253) {
                        uint _e2255 = young;
                        float2 _e2258 = asfloat(parts.Load2(0+_e2255*40));
                        d_4 = (_e2258 - p_1.pos);
                        float2 _e2262 = d_4;
                        float2 _e2263 = d_4;
                        d_4 = (_e2262 - (world * round((_e2263 / world))));
                        float _e2269 = d_4.y;
                        float _e2271 = d_4.x;
                        const float _e2272 = atan2z(_e2269, _e2271);
                        float2 _e2273 = rate;
                        rate = (_e2273 - (4.0 * float2(cos((2.0 * _e2272)), sin((2.0 * _e2272)))));
                    }
                }
            }
            bool _e2284 = born;
            if (_e2284) {
                mother = NONE;
                kinFound = false;
                if (same) {
                    local_53 = recent;
                } else {
                    local_53 = false;
                }
                bool _e2292 = local_53;
                if (_e2292) {
                    uint _e2296 = asuint(sway.Load(32+_e533*120));
                    local_54 = ((_e2296 & LOOK_BORN) != 0u);
                } else {
                    local_54 = false;
                }
                bool wasBud = local_54;
                uint _e2304 = asuint(sway.Load(44+_e533*120));
                float2 wasShift = float2(f16tof32(_e2304), f16tof32((_e2304) >> 16));
                fit = 1000000000.0;
                c_8 = 0u;
                uint2 loop_bound_25 = uint2(4294967295u, 4294967295u);
                bool loop_init_25 = true;
                while(true) {
                    if (all(loop_bound_25 == uint2(0u, 0u))) { break; }
                    loop_bound_25 -= uint2(loop_bound_25.y == 0u, 1u);
                    if (!loop_init_25) {
                        uint _e2408 = c_8;
                        c_8 = (_e2408 + 1u);
                    }
                    loop_init_25 = false;
                    uint _e2310 = c_8;
                    if ((_e2310 < TOUCH_N)) {
                    } else {
                        break;
                    }
                    {
                        uint _e2313 = c_8;
                        uint j_6 = best[min(uint(_e2313), 5u)];
                        if ((j_6 == NONE)) {
                            break;
                        }
                        Particle m = ConstructParticle(asfloat(parts.Load2(j_6*40+0)), asfloat(parts.Load2(j_6*40+8)), asuint(parts.Load(j_6*40+16)), asfloat(parts.Load(j_6*40+20)), asfloat(parts.Load(j_6*40+24)), asuint(parts.Load(j_6*40+28)), asuint(parts.Load(j_6*40+32)), asuint(parts.Load(j_6*40+36)));
                        if (!((m.kind < FIRST_LIFE))) {
                            if (((m.info & 15u) == 9u)) {
                                local_56 = (m.age < p_1.age);
                            } else {
                                local_56 = false;
                            }
                            bool _e2338 = local_56;
                            local_55 = _e2338;
                        } else {
                            local_55 = true;
                        }
                        bool _e2340 = local_55;
                        if (_e2340) {
                            continue;
                        }
                        if ((m.kind == p_1.kind)) {
                            dm = (m.pos - p_1.pos);
                            float2 _e2348 = dm;
                            float2 _e2349 = dm;
                            dm = (_e2348 - (world * round((_e2349 / world))));
                            uint _e2354 = c_8;
                            float2 _e2356 = dm;
                            const float2 _e2357 = dirz(_e2356);
                            const float2 _e2358 = dirz(wasShift);
                            uint _e2362 = c_8;
                            if (wasBud) {
                                local_57 = (dot(wasShift, wasShift) > 1e-8);
                            } else {
                                local_57 = false;
                            }
                            bool _e2373 = local_57;
                            float e_6 = (_e2373 ? ((1.0 - dot(_e2357, _e2358)) + (float(_e2362) * 0.0001)) : float(_e2354));
                            bool _e2375 = kinFound;
                            if (!(!(_e2375))) {
                                float _e2380 = fit;
                                local_58 = (e_6 < _e2380);
                            } else {
                                local_58 = true;
                            }
                            bool _e2383 = local_58;
                            if (_e2383) {
                                mother = j_6;
                                fit = e_6;
                            }
                            kinFound = true;
                            if (!(wasBud)) {
                                break;
                            }
                            continue;
                        }
                        bool _e2386 = kinFound;
                        if (!(_e2386)) {
                            uint _e2390 = mother;
                            local_59 = (_e2390 == NONE);
                        } else {
                            local_59 = false;
                        }
                        bool _e2394 = local_59;
                        if (_e2394) {
                            uint _e2401 = asuint(genomes.Load(164+m.kind*224));
                            uint _e2403 = asuint(genomes.Load(160+p_1.kind*224));
                            local_60 = (_e2401 == _e2403);
                        } else {
                            local_60 = false;
                        }
                        bool _e2406 = local_60;
                        if (_e2406) {
                            mother = j_6;
                        }
                    }
                }
                uint _e2410 = mother;
                if ((_e2410 != NONE)) {
                    uint base = (_e533 * TOUCH_N);
                    c_9 = 1u;
                    uint2 loop_bound_26 = uint2(4294967295u, 4294967295u);
                    bool loop_init_26 = true;
                    while(true) {
                        if (all(loop_bound_26 == uint2(0u, 0u))) { break; }
                        loop_bound_26 -= uint2(loop_bound_26.y == 0u, 1u);
                        if (!loop_init_26) {
                            uint _e2445 = c_9;
                            c_9 = (_e2445 + 1u);
                        }
                        loop_init_26 = false;
                        uint _e2417 = c_9;
                        if ((_e2417 < TOUCH_N)) {
                        } else {
                            break;
                        }
                        {
                            uint _e2421 = c_9;
                            uint t_6 = asuint(touch.Load((base + _e2421)*4));
                            if ((t_6 != NONE)) {
                                uint _e2431 = mother;
                                local_61 = ((t_6 & TOUCH_IDX) == _e2431);
                            } else {
                                local_61 = false;
                            }
                            bool _e2434 = local_61;
                            if (_e2434) {
                                uint _e2436 = c_9;
                                uint _e2441 = asuint(touch.Load(base*4));
                                touch.Store((base + _e2436)*4, asuint(_e2441));
                                touch.Store(base*4, asuint(t_6));
                                break;
                            }
                        }
                    }
                }
                shiftT = (0.0).xx;
                haveT = false;
                uint _e2452 = mother;
                if ((_e2452 != NONE)) {
                    uint _e2456 = mother;
                    Particle m_1 = ConstructParticle(asfloat(parts.Load2(_e2456*40+0)), asfloat(parts.Load2(_e2456*40+8)), asuint(parts.Load(_e2456*40+16)), asfloat(parts.Load(_e2456*40+20)), asfloat(parts.Load(_e2456*40+24)), asuint(parts.Load(_e2456*40+28)), asuint(parts.Load(_e2456*40+32)), asuint(parts.Load(_e2456*40+36)));
                    d_5 = (m_1.pos - p_1.pos);
                    float2 _e2463 = d_5;
                    float2 _e2464 = d_5;
                    d_5 = (_e2463 - (world * round((_e2464 / world))));
                    float2 _e2469 = d_5;
                    float dist = length(_e2469);
                    const float _e2471 = drawnSize(m_1);
                    float inner = (0.0595 * _e2471);
                    if ((dist > inner)) {
                        local_62 = (dist < ((4.0 * radius) + (2.0 * inner)));
                    } else {
                        local_62 = false;
                    }
                    bool _e2484 = local_62;
                    if (_e2484) {
                        float2 _e2485 = d_5;
                        const float _e2491 = budGrowth(p_1.age, _e1811);
                        shiftT = (((_e2485 / (dist).xx) * (dist - inner)) * (1.0 - _e2491));
                        haveT = true;
                    }
                    if (!(same)) {
                        bool _e2499 = kinFound;
                        local_63 = !(_e2499);
                    } else {
                        local_63 = false;
                    }
                    bool _e2502 = local_63;
                    if (_e2502) {
                        local_64 = (cause == 9u);
                    } else {
                        local_64 = false;
                    }
                    bool _e2508 = local_64;
                    if (_e2508) {
                        novel = true;
                    }
                }
                float2 _e2510 = shiftT;
                shift = _e2510;
                if (same) {
                    local_65 = recent;
                } else {
                    local_65 = false;
                }
                bool _e2514 = local_65;
                if (_e2514) {
                    uint _e2518 = asuint(sway.Load(32+_e533*120));
                    local_66 = ((_e2518 & LOOK_BORN) != 0u);
                } else {
                    local_66 = false;
                }
                bool _e2524 = local_66;
                if (_e2524) {
                    const float _e2526 = budGrowth(p_1.age, _e1811);
                    float grown = (1.0 - _e2526);
                    float _e2530 = sdt;
                    const float _e2534 = budGrowth(max((p_1.age - _e2530), 0.0), _e1811);
                    float before = (1.0 - _e2534);
                    uint _e2538 = asuint(sway.Load(44+_e533*120));
                    float2 held = (float2(f16tof32(_e2538), f16tof32((_e2538) >> 16)) * clamp((grown / max(before, 0.001)), 0.0, 1.0));
                    float _e2547 = dt;
                    uint _e2552 = views.count[0].z;
                    float dtS = min((_e2547 * asfloat(_e2552)), 0.5);
                    float2 _e2557 = shiftT;
                    bool _e2558 = haveT;
                    shift = lerp(held, (_e2558 ? _e2557 : held), (1.0 - exp((-(dtS) / 0.06))));
                }
            }
            const uint _e2569 = roleOf(p_1.info);
            bool _e2575 = born;
            uint _e2578 = biteAt;
            bool _e2584 = novel;
            uint look = ((((p_1.kind | (_e2569 << 10u)) | (_e2575 ? LOOK_BORN : 0u)) | (_e2578 << 13u)) | (_e2584 ? LOOK_NOVEL : 0u));
            anchor = (-1.0).xx;
            uint _e2592 = asuint(genomes.Load(0+48+p_1.kind*224));
            if ((_e2592 < 2147483648u)) {
                float _e2599 = asfloat(genomes.Load(12+208+p_1.kind*224));
                local_67 = (_e2599 >= 0.5);
            } else {
                local_67 = false;
            }
            bool _e2603 = local_67;
            if (_e2603) {
                float _e2607 = asfloat(genomes.Load(152+p_1.kind*224));
                local_68 = (_e2607 > 0.55);
            } else {
                local_68 = false;
            }
            bool isJellySp = local_68;
            if (isJellySp) {
                local_69 = ((p_1.info & JELLY_TORN) != 0u);
            } else {
                local_69 = false;
            }
            bool _e2620 = local_69;
            if (_e2620) {
                const uint _e2624 = genOf(p_1.info);
                local_70 = (_e2624 < TEAR_HEAL);
            } else {
                local_70 = false;
            }
            bool _e2628 = local_70;
            if (_e2628) {
                const uint _e2630 = genOf(p_1.info);
                bool surging = (_e2630 < 20u);
                float2 _e2634 = asfloat(sway.Load2(56+_e533*120));
                float _e2637 = asfloat(sway.Load(36+_e533*120));
                float2 carried = (_e2634 + (surging ? (0.0).xx : (p_1.vel * clamp((simNow - _e2637), 0.0, 0.5))));
                if (same) {
                    float _e2656 = asfloat(sway.Load(0+56+_e533*120));
                    local_71 = (_e2656 >= 0.0);
                } else {
                    local_71 = false;
                }
                bool _e2660 = local_71;
                anchor = (_e2660 ? (carried - (world * floor((carried / world)))) : p_1.pos);
            } else {
                if (isJellySp) {
                    float _e2665 = asfloat(genomes.Load(176+p_1.kind*224));
                    local_72 = (_e2665 > 0.15);
                } else {
                    local_72 = false;
                }
                bool _e2669 = local_72;
                if (_e2669) {
                    if (same) {
                        float _e2674 = asfloat(sway.Load(0+56+_e533*120));
                        local_73 = (_e2674 <= -1.5);
                    } else {
                        local_73 = false;
                    }
                    bool _e2678 = local_73;
                    if (_e2678) {
                        float2 _e2680 = asfloat(sway.Load2(56+_e533*120));
                        anchor = _e2680;
                    } else {
                        p0_ = (p_1.pos - (world * floor((p_1.pos / world))));
                        uint _e2689 = i;
                        uint4 it_1 = asuint(intent.Load4(_e2689*16));
                        k_2 = 0u;
                        uint2 loop_bound_27 = uint2(4294967295u, 4294967295u);
                        bool loop_init_27 = true;
                        while(true) {
                            if (all(loop_bound_27 == uint2(0u, 0u))) { break; }
                            loop_bound_27 -= uint2(loop_bound_27.y == 0u, 1u);
                            if (!loop_init_27) {
                                uint _e2760 = k_2;
                                k_2 = (_e2760 + 1u);
                            }
                            loop_init_27 = false;
                            uint _e2694 = k_2;
                            if ((_e2694 < 8u)) {
                            } else {
                                break;
                            }
                            {
                                uint _e2697 = k_2;
                                uint _e2701 = best[min(uint((_e2697 - 2u)), 5u)];
                                uint _e2704 = k_2;
                                uint _e2708 = k_2;
                                uint pj = ((_e2708 < 2u) ? ((_e2704 == 0u) ? it_1.z : it_1.w) : _e2701);
                                if ((pj == NONE)) {
                                    uint _e2714 = k_2;
                                    if ((_e2714 >= 2u)) {
                                        break;
                                    }
                                    continue;
                                }
                                if ((pj >= ((NagaBufferLength(parts) - 0) / 40))) {
                                    continue;
                                }
                                Particle qp = ConstructParticle(asfloat(parts.Load2(pj*40+0)), asfloat(parts.Load2(pj*40+8)), asuint(parts.Load(pj*40+16)), asfloat(parts.Load(pj*40+20)), asfloat(parts.Load(pj*40+24)), asuint(parts.Load(pj*40+28)), asuint(parts.Load(pj*40+32)), asuint(parts.Load(pj*40+36)));
                                if ((qp.kind != p_1.kind)) {
                                    continue;
                                }
                                const uint _e2727 = heldSlot(qp.id);
                                if ((_e2727 == NONE)) {
                                    continue;
                                }
                                float2 qAnchor = asfloat(sway.Load2(56+_e2727*120));
                                if ((qAnchor.x <= -1.5)) {
                                    float2 qp0_ = (-(qAnchor) - (2.0).xx);
                                    qd = (qp.pos - qp0_);
                                    float2 _e2744 = qd;
                                    float2 _e2745 = qd;
                                    qd = (_e2744 - (world * round((_e2745 / world))));
                                    float2 _e2751 = qd;
                                    p0_ = (p_1.pos - _e2751);
                                    float2 _e2753 = p0_;
                                    float2 _e2754 = p0_;
                                    p0_ = (_e2753 - (world * floor((_e2754 / world))));
                                    break;
                                }
                            }
                        }
                        float2 _e2762 = p0_;
                        anchor = -((_e2762 + (2.0).xx));
                    }
                }
            }
            if (same) {
                uint _e2769 = actInfo;
                local_74 = (_e2769 != 0u);
            } else {
                local_74 = false;
            }
            bool _e2773 = local_74;
            if (_e2773) {
                float _e2774 = actAge;
                float _e2775 = sdt;
                actAge = min((_e2774 + max(_e2775, 0.0)), 10.0);
                float _e2781 = actDur;
                if (!((_e2781 <= 0.01))) {
                    float _e2787 = actAge;
                    float _e2788 = actDur;
                    local_75 = (_e2787 >= _e2788);
                } else {
                    local_75 = true;
                }
                bool _e2791 = local_75;
                if (_e2791) {
                    actInfo = 0u;
                    actAge = 0.0;
                    actDur = 0.0;
                }
            } else {
                if (!(same)) {
                    actInfo = 0u;
                    actAge = 0.0;
                    actDur = 0.0;
                    actTarget = (0.0).xx;
                }
            }
            float _e2801 = kinW;
            float tightT = min(_e2801, 1.0);
            float _e2804 = dt;
            uint _e2809 = views.count[0].z;
            float dtE = min((_e2804 * asfloat(_e2809)), 0.5);
            uint _e2815 = asuint(sway.Load(112+_e533*120));
            if (same) {
                local_76 = recent;
            } else {
                local_76 = false;
            }
            bool _e2828 = local_76;
            if (_e2828) {
                bool _e2831 = born;
                local_77 = !(_e2831);
            } else {
                local_77 = false;
            }
            bool _e2834 = local_77;
            float tight = (_e2834 ? lerp(float2(f16tof32(_e2815), f16tof32((_e2815) >> 16)).x, tightT, (1.0 - exp((-(dtE) / 0.2)))) : tightT);
            float2 _e2839 = vel;
            float2 _e2841 = bend;
            float2 _e2843 = squash;
            float2 _e2845 = rate;
            float2 _e2847 = face;
            float _e2849 = pack;
            float _e2850 = fed;
            float _e2851 = seenE;
            float2 _e2852 = float2(_e2850, _e2851);
            float2 _e2854 = shift;
            float2 _e2856 = ev;
            float _e2858 = sleep;
            float _e2859 = markSize;
            float2 _e2860 = float2(_e2858, _e2859);
            float2 _e2862 = anchor;
            float2 _e2863 = rawVel;
            float _e2865 = faceOmega;
            float _e2866 = paceEased;
            float2 _e2867 = float2(_e2865, _e2866);
            float2 _e2869 = bend2_;
            float2 _e2871 = pear;
            float2 _e2873 = pearV;
            float2 _e2875 = visOff;
            float2 _e2877 = visVel;
            uint _e2879 = mealCol;
            uint _e2880 = actInfo;
            float _e2881 = actAge;
            float _e2882 = actDur;
            float2 _e2883 = float2(_e2881, _e2882);
            float2 _e2885 = actTarget;
            float2 _e2887 = float2(tight, 0.0);
            {
                Sway _value4 = ConstructSway(p_1.id, (f32tof16(_e2839[0]) | f32tof16(_e2839[1]) << 16), (f32tof16(_e2841[0]) | f32tof16(_e2841[1]) << 16), now_1, (f32tof16(_e2843[0]) | f32tof16(_e2843[1]) << 16), (f32tof16(_e2845[0]) | f32tof16(_e2845[1]) << 16), (f32tof16(_e2847[0]) | f32tof16(_e2847[1]) << 16), _e2849, look, simNow, (f32tof16(_e2852[0]) | f32tof16(_e2852[1]) << 16), (f32tof16(_e2854[0]) | f32tof16(_e2854[1]) << 16), (f32tof16(_e2856[0]) | f32tof16(_e2856[1]) << 16), (f32tof16(_e2860[0]) | f32tof16(_e2860[1]) << 16), _e2862, (f32tof16(_e2863[0]) | f32tof16(_e2863[1]) << 16), (f32tof16(_e2867[0]) | f32tof16(_e2867[1]) << 16), (f32tof16(_e2869[0]) | f32tof16(_e2869[1]) << 16), (f32tof16(_e2871[0]) | f32tof16(_e2871[1]) << 16), (f32tof16(_e2873[0]) | f32tof16(_e2873[1]) << 16), (f32tof16(_e2875[0]) | f32tof16(_e2875[1]) << 16), (f32tof16(_e2877[0]) | f32tof16(_e2877[1]) << 16), _e2879, _e2880, (f32tof16(_e2883[0]) | f32tof16(_e2883[1]) << 16), _e2885, (f32tof16(_e2887[0]) | f32tof16(_e2887[1]) << 16));
                sway.Store(_e533*120+0, asuint(_value4.id));
                sway.Store(_e533*120+4, asuint(_value4.vel));
                sway.Store(_e533*120+8, asuint(_value4.bend));
                sway.Store(_e533*120+12, asuint(_value4.time));
                sway.Store(_e533*120+16, asuint(_value4.squash));
                sway.Store(_e533*120+20, asuint(_value4.rate));
                sway.Store(_e533*120+24, asuint(_value4.face));
                sway.Store(_e533*120+28, asuint(_value4.pack));
                sway.Store(_e533*120+32, asuint(_value4.look));
                sway.Store(_e533*120+36, asuint(_value4.simT));
                sway.Store(_e533*120+40, asuint(_value4.fed));
                sway.Store(_e533*120+44, asuint(_value4.shift));
                sway.Store(_e533*120+48, asuint(_value4.ev));
                sway.Store(_e533*120+52, asuint(_value4.sleep));
                sway.Store2(_e533*120+56, asuint(_value4.anchor));
                sway.Store(_e533*120+64, asuint(_value4.rawVel));
                sway.Store(_e533*120+68, asuint(_value4.faceW));
                sway.Store(_e533*120+72, asuint(_value4.bend2_));
                sway.Store(_e533*120+76, asuint(_value4.pear));
                sway.Store(_e533*120+80, asuint(_value4.pearV));
                sway.Store(_e533*120+84, asuint(_value4.visOff));
                sway.Store(_e533*120+88, asuint(_value4.visVel));
                sway.Store(_e533*120+92, asuint(_value4.mealCol));
                sway.Store(_e533*120+96, asuint(_value4.actInfo));
                sway.Store(_e533*120+100, asuint(_value4.actTime));
                sway.Store2(_e533*120+104, asuint(_value4.actTarget));
                sway.Store(_e533*120+112, asuint(_value4.ease));
            }
        }
    }
    return;
}
