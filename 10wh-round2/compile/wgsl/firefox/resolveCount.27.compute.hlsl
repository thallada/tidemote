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

struct Hand {
    float4 lamp;
    float4 stage;
    float4 rod;
    float4 cut;
    float4 more;
    uint4 ids;
    float4 suck;
    float4 needle;
    float4 wake;
    float4 eddies[20];
};

struct Sim {
    float2 world;
    uint2 grid;
    uint count;
    uint frame;
    float dt;
    float time;
    float season;
    float abio;
    uint seed;
    float maxSpeed;
    uint seedKinds;
    float pSilt;
    float wph0_;
    float pHusk;
    float ambient;
    float wph1_;
    float wph2_;
    float wph3_;
    float4 waves[4];
    float4 tide[4];
    float4 tidePh;
    float4 rock;
    uint tick;
    uint ticks;
    float tbg;
    uint maxScan;
    float4 pond;
    float4 weather;
    float4 duck;
    float4 duckB;
    float4 drops[4];
    Hand hand;
    float4 watch;
    uint4 watchEv;
    float4 edgePh;
    uint4 wraps;
};

static const uint MAXK = 1024u;
static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint HUSK = 2u;
static const uint LITTER = 32768u;
static const uint STONE = 3u;
static const uint NONE = 4294967295u;
static const uint MEAL_CLAIM = 2147483648u;
static const uint MAX_CELLS = 524288u;
static const uint META_POP = 1040u;
static const uint META_DEATH = 2064u;
static const uint META_ENERGY = 2128u;
static const uint META_CLAIM = 2322u;
static const uint JELLY_TORN = 1073741824u;
static const uint WILL_BITS = 251658240u;
static const uint LIVE_BIT = 2147483648u;
static const uint SPL_WORDS = 22529u;
static const uint SPL_CAUSE = 1025u;
static const uint SPL_NC = 8u;
static const uint HAND_WORDS = 38732u;
static const uint NOTE_WORDS = 16388u;
static const uint HEAT_ACC_WORDS = 1048644u;
static const uint PIPE_TAKE = 256u;
static const uint PIPE_TAKE_W = 8u;
static const uint H_TAKEN = 2048u;
static const uint NOTE_MAX = 2048u;
static const uint NOTE_W = 8u;
static const uint NOTE_LITTER = 33554432u;
static const uint EV_KILL = 1u;
static const uint EV_GRAZED = 2u;
static const uint EV_BITE = 3u;
static const uint EV_SCAVENGE = 4u;
static const uint EV_BIRTH = 5u;
static const uint EV_NEEDLE = 15u;
static const bool HEAT_ON = true;
static const uint MATTER_COPIES = 32u;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer parts : register(u1);
RWByteAddressBuffer countsA : register(u4);
RWByteAddressBuffer aux : register(u8);
RWByteAddressBuffer intent : register(u9);
RWByteAddressBuffer genomes : register(u10);
RWByteAddressBuffer ledger : register(u11);
RWByteAddressBuffer stoneGrid : register(u14);
groupshared uint hist[1024];
groupshared uint roleHist[3];
groupshared uint matterHist[160];

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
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

Grow growOf(Genome g)
{
    uint _e2 = g.dev.w;
    float4 w = (float4(_e2 & 0xFF, _e2 >> 8 & 0xFF, _e2 >> 16 & 0xFF, _e2 >> 24) / 255.0);
    uint every = (g.dev.z >> 29u);
    float curl = ((w.y * 2.0) - 1.0);
    const Grow grow = ConstructGrow((g.dev.x >= 2147483648u), lerp(0.25, 2.1, (float((g.dev.y >> 24u)) / 255.0)), ((every == 1u) ? 2u : every), (((curl * curl) * curl) * 0.7), min(naga_f2u32((w.z * 5.0)), 4u), min(naga_f2u32((w.w * 4.0)), 3u), float3(g.beat.x, (g.beat.y * 6.2831855), g.beat.z));
    return grow;
}

float turnAngle(Grow gr, uint turn, uint gen)
{
    bool local_20 = (bool)0;

    if ((gr.pattern == 4u)) {
        local_20 = ((gen & 1u) == 1u);
    } else {
        local_20 = false;
    }
    bool _e16 = local_20;
    float curl_1 = (_e16 ? -(gr.curl) : gr.curl);
    float side = (float((turn == 1u)) - float((turn == 2u)));
    return (curl_1 + ((side * gr.angle) * ((gr.pattern == 3u) ? 0.5 : 1.0)));
}

float2 rot2_(float2 v_1, float a)
{
    float c_3 = cos(a);
    float s_3 = sin(a);
    return float2(((c_3 * v_1.x) - (s_3 * v_1.y)), ((s_3 * v_1.x) + (c_3 * v_1.y)));
}

float3 naga_mod(float3 lhs, float3 rhs) {
    return lhs - rhs * trunc(lhs / rhs);
}

float3 hsl2rgb(float h, float s_1, float l_1)
{
    float3 k_3 = naga_mod((float3(0.0, 8.0, 4.0) + ((h * 12.0)).xxx), (12.0).xxx);
    float a_2 = (s_1 * min(l_1, (1.0 - l_1)));
    return ((l_1).xxx - (a_2 * clamp(min((k_3 - (3.0).xxx), ((9.0).xxx - k_3)), (-1.0).xxx, (1.0).xxx)));
}

float3 roleColor(Genome g_1, uint r)
{
    const float3 _e18 = hsl2rgb(frac(((g_1.hue + (float(r) * g_1.roleHue)) + 1.0)), g_1.sat, (g_1.lum * (1.0 - (0.08 * float(r)))));
    return _e18;
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint splBase()
{
    return ((((((NagaBufferLengthRW(ledger) - 0) / 4) - SPL_WORDS) - HAND_WORDS) - NOTE_WORDS) - HEAT_ACC_WORDS);
}

uint handAt()
{
    return (((((NagaBufferLengthRW(ledger) - 0) / 4) - HAND_WORDS) - NOTE_WORDS) - HEAT_ACC_WORDS);
}

uint noteAt()
{
    return ((((NagaBufferLengthRW(ledger) - 0) / 4) - NOTE_WORDS) - HEAT_ACC_WORDS);
}

bool watched(float2 pos)
{
    float2 d = (float2)0;
    bool local_21 = (bool)0;
    bool local_22 = (bool)0;

    float4 _e3 = sim.watch;
    d = (pos - _e3.xy);
    float2 _e7 = d;
    float2 _e10 = sim.world;
    float2 _e11 = d;
    float2 _e14 = sim.world;
    d = (_e7 - (_e10 * floor((_e11 / _e14))));
    float _e22 = sim.watch.z;
    if ((_e22 > 0.0)) {
        float _e28 = d.x;
        float _e32 = sim.watch.z;
        local_21 = (_e28 < _e32);
    } else {
        local_21 = false;
    }
    bool _e35 = local_21;
    if (_e35) {
        float _e39 = d.y;
        float _e43 = sim.watch.w;
        local_22 = (_e39 < _e43);
    } else {
        local_22 = false;
    }
    bool _e46 = local_22;
    return _e46;
}

uint pcg(uint v_2)
{
    uint s_4 = ((v_2 * 747796405u) + 2891336453u);
    uint w_1 = (((s_4 >> ((s_4 >> 28u) + 4u)) ^ s_4) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

void note(uint ev, uint kind, uint id, float2 pos_1, uint ak, uint aid, float2 apos)
{
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;

    const bool _e7 = watched(pos_1);
    if (!(!(_e7))) {
        uint _e15 = sim.watchEv.x;
        local_23 = ((_e15 & (1u << (ev & 31u))) == 0u);
    } else {
        local_23 = true;
    }
    bool _e24 = local_23;
    if (_e24) {
        return;
    }
    if (((ev & 31u) == EV_BITE)) {
        uint _e33 = sim.tick;
        const uint _e37 = pcg((id ^ (_e33 * 2654435761u)));
        uint _e41 = sim.watchEv.y;
        local_24 = (_e37 > _e41);
    } else {
        local_24 = false;
    }
    bool _e44 = local_24;
    if (_e44) {
        return;
    }
    const uint _e45 = noteAt();
    uint _e51; ledger.InterlockedAdd(_e45*4, 1u, _e51);
    uint o = ((_e45 + 4u) + (naga_mod(_e51, NOTE_MAX) * NOTE_W));
    { uint dummy = 0; ledger.InterlockedExchange(o*4, ((ev | ((kind & 1023u) << 5u)) | ((ak & 1023u) << 15u)), dummy); }
    { uint dummy_1 = 0; ledger.InterlockedExchange((o + 1u)*4, id, dummy_1); }
    { uint dummy_2 = 0; ledger.InterlockedExchange((o + 2u)*4, aid, dummy_2); }
    { uint dummy_3 = 0; ledger.InterlockedExchange((o + 3u)*4, asuint(pos_1.x), dummy_3); }
    { uint dummy_4 = 0; ledger.InterlockedExchange((o + 4u)*4, asuint(pos_1.y), dummy_4); }
    uint _e95 = sim.tick;
    { uint dummy_5 = 0; ledger.InterlockedExchange((o + 5u)*4, _e95, dummy_5); }
    { uint dummy_6 = 0; ledger.InterlockedExchange((o + 6u)*4, asuint(apos.x), dummy_6); }
    { uint dummy_7 = 0; ledger.InterlockedExchange((o + 7u)*4, asuint(apos.y), dummy_7); }
    return;
}

void noteSelf(uint ev_1, uint kind_1, uint id_1, float2 pos_2)
{
    note(ev_1, kind_1, id_1, pos_2, 0u, NONE, pos_2);
    return;
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

bool drawn(uint id_2)
{
    uint lo = 0u;
    uint hi = (uint)0;
    bool local_25 = (bool)0;

    uint n = sim.hand.ids.w;
    const uint _e6 = handAt();
    hi = n;
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        uint _e10 = lo;
        uint _e11 = hi;
        if ((_e10 < _e11)) {
        } else {
            break;
        }
        {
            uint _e13 = lo;
            uint _e14 = hi;
            uint mid = naga_div((_e13 + _e14), 2u);
            uint _e21; ledger.InterlockedOr((_e6 + mid)*4, 0, _e21);
            if ((_e21 < id_2)) {
                lo = (mid + 1u);
            } else {
                hi = mid;
            }
        }
    }
    uint _e25 = lo;
    if ((_e25 < n)) {
        uint _e30 = lo;
        uint _e33; ledger.InterlockedOr((_e6 + _e30)*4, 0, _e33);
        local_25 = (_e33 == id_2);
    } else {
        local_25 = false;
    }
    bool _e36 = local_25;
    return _e36;
}

uint heatAccAt()
{
    return (((NagaBufferLengthRW(ledger) - 0) / 4) - HEAT_ACC_WORDS);
}

void splCause(uint k_2, uint c_1)
{
    const uint _e3 = splBase();
    uint _e12; ledger.InterlockedAdd((((_e3 + SPL_CAUSE) + (k_2 * SPL_NC)) + c_1)*4, 1u, _e12);
    return;
}

float rnd(inout uint s_2)
{
    uint _e1 = s_2;
    const uint _e2 = pcg(_e1);
    s_2 = _e2;
    uint _e3 = s_2;
    return (float((_e3 >> 8u)) / 16777216.0);
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint cellOf(float2 p_1)
{
    uint2 _e3 = sim.grid;
    int2 g_4 = int2(_e3);
    int2 c_4 = clamp(naga_f2i32(floor(p_1)), (int(0)).xx, asint(asuint(g_4) - asuint((int(1)).xx)));
    uint _e18 = sim.grid.x;
    return ((uint(c_4.y) * _e18) + uint(c_4.x));
}

float2 handD(float2 p_2, float2 c_2)
{
    float2 d_1 = (float2)0;

    d_1 = (p_2 - c_2);
    float2 _e4 = d_1;
    float2 _e7 = sim.world;
    float2 _e8 = d_1;
    float2 _e11 = sim.world;
    d_1 = (_e4 - (_e7 * round((_e8 / _e11))));
    float2 _e16 = d_1;
    return _e16;
}

float2 wrapPos(float2 p_3)
{
    float2 _e3 = sim.world;
    float2 _e6 = sim.world;
    return (p_3 - (_e3 * floor((p_3 / _e6))));
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

uint wrapCell(int x, int y)
{
    uint _e5 = sim.grid.x;
    int gw = int(_e5);
    uint _e10 = sim.grid.y;
    int gh = int(_e10);
    uint _e19 = sim.grid.x;
    return ((uint(naga_mod(asint(asuint(naga_mod(y, gh)) + asuint(gh)), gh)) * _e19) + uint(naga_mod(asint(asuint(naga_mod(x, gw)) + asuint(gw)), gw)));
}

uint dietGuild(Genome g_2)
{
    if ((g_2.photo > 0.55)) {
        return 0u;
    }
    float m = max(g_2.dFlesh, max(g_2.dHusk, g_2.dGlint));
    if ((g_2.dFlesh >= m)) {
        return 2u;
    }
    if ((g_2.dHusk >= m)) {
        return 3u;
    }
    return 1u;
}

uint ledgerGuild(Genome g_3)
{
    const uint _e1 = dietGuild(g_3);
    if (true) {
        return _e1;
    }
    if ((_e1 != 0u)) {
        return 3u;
    }
    if ((g_3.adhesion <= 0.15)) {
        return 2u;
    }
    const Grow _e12 = growOf(g_3);
    return (_e12.tree ? 1u : 0u);
}

uint newId()
{
    uint id_3 = (uint)0;

    uint _e3; ledger.InterlockedAdd(0, 1u, _e3);
    id_3 = _e3;
    uint _e5 = id_3;
    if ((_e5 == NONE)) {
        uint _e11; ledger.InterlockedAdd(0, 1u, _e11);
        id_3 = _e11;
    }
    uint _e12 = id_3;
    return _e12;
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

void noteBy(uint ev_2, Particle p_4, uint a_1)
{
    const bool _e4 = watched(p_4.pos);
    if (!(_e4)) {
        return;
    }
    uint _e8 = sim.count;
    if ((a_1 < _e8)) {
        Particle q_2 = ConstructParticle(asfloat(parts.Load2(a_1*40+0)), asfloat(parts.Load2(a_1*40+8)), asuint(parts.Load(a_1*40+16)), asfloat(parts.Load(a_1*40+20)), asfloat(parts.Load(a_1*40+24)), asuint(parts.Load(a_1*40+28)), asuint(parts.Load(a_1*40+32)), asuint(parts.Load(a_1*40+36)));
        note(ev_2, p_4.kind, p_4.id, p_4.pos, q_2.kind, q_2.id, q_2.pos);
        return;
    } else {
        noteSelf(ev_2, p_4.kind, p_4.id, p_4.pos);
        return;
    }
}

bool jellyBody(Particle p_5, uint i)
{
    bool local_26 = (bool)0;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;

    if (false) {
        return false;
    }
    float adh = asfloat(genomes.Load(176+p_5.kind*224));
    float _e11 = asfloat(genomes.Load(12+208+p_5.kind*224));
    if (!((_e11 < 0.5))) {
        float _e18 = asfloat(genomes.Load(152+p_5.kind*224));
        local_26 = (_e18 <= 0.55);
    } else {
        local_26 = true;
    }
    bool _e22 = local_26;
    if (!(_e22)) {
        uint _e28 = asuint(genomes.Load(0+48+p_5.kind*224));
        local_27 = (_e28 >= 2147483648u);
    } else {
        local_27 = true;
    }
    bool _e32 = local_27;
    if (!(_e32)) {
        local_28 = (adh <= 0.15);
    } else {
        local_28 = true;
    }
    bool _e39 = local_28;
    if (!(_e39)) {
        local_29 = (((adh - 0.5) / 0.4) > 0.9);
    } else {
        local_29 = true;
    }
    bool _e50 = local_29;
    if (_e50) {
        return false;
    }
    if (!(((p_5.info & JELLY_TORN) != 0u))) {
        uint _e63 = asuint(intent.Load(8+i*16));
        local_30 = (_e63 != NONE);
    } else {
        local_30 = true;
    }
    bool _e67 = local_30;
    if (!(_e67)) {
        uint _e74 = asuint(intent.Load(12+i*16));
        local_31 = (_e74 != NONE);
    } else {
        local_31 = true;
    }
    bool _e78 = local_31;
    return _e78;
}

typedef uint ret_Constructarray6_uint_[6];
ret_Constructarray6_uint_ Constructarray6_uint_(uint arg0, uint arg1, uint arg2, uint arg3, uint arg4, uint arg5) {
    uint ret[6] = { arg0, arg1, arg2, arg3, arg4, arg5 };
    return ret;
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

[numthreads(256, 1, 1)]
void resolveCount(uint3 gid : SV_DispatchThreadID, uint l : SV_GroupIndex)
{
    [loop]
    for (uint zero_flat_index = l; zero_flat_index < 1024u; zero_flat_index += 256u) {
        uint zero_index = zero_flat_index;
        hist[zero_index] = (uint)0;
    }
    [loop]
    for (uint zero_flat_index_1 = l; zero_flat_index_1 < 3u; zero_flat_index_1 += 256u) {
        uint zero_index_1 = zero_flat_index_1;
        roleHist[zero_index_1] = (uint)0;
    }
    [loop]
    for (uint zero_flat_index_2 = l; zero_flat_index_2 < 160u; zero_flat_index_2 += 256u) {
        uint zero_index_2 = zero_flat_index_2;
        matterHist[zero_index_2] = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    uint k = (uint)0;
    Particle p = (Particle)0;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    uint q = 0u;
    uint q_1 = 0u;
    uint s = (uint)0;
    uint action = 0u;
    uint act = 0u;
    uint ck = 0u;
    float bites = 1.0;
    uint by = (uint)0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;
    float2 toward = (float2)0;
    float2 dir = (float2)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    float2 hd = (float2)0;
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;
    uint k_1 = (uint)0;
    uint v = (uint)0;
    uint c = (uint)0;

    k = l;
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init) {
            uint _e10 = k;
            k = (_e10 + 256u);
        }
        loop_init = false;
        uint _e3 = k;
        if ((_e3 < MAXK)) {
        } else {
            break;
        }
        {
            uint _e7 = k;
            { uint dummy_8 = 0; InterlockedExchange(hist[min(uint(_e7), 1023u)], 0u, dummy_8); }
        }
    }
    if ((l < 160u)) {
        { uint dummy_9 = 0; InterlockedExchange(matterHist[min(uint(l), 159u)], 0u, dummy_9); }
    }
    if ((l < 3u)) {
        { uint dummy_10 = 0; InterlockedExchange(roleHist[min(uint(l), 2u)], 0u, dummy_10); }
    }
    GroupMemoryBarrierWithGroupSync();
    uint i_1 = gid.x;
    uint _e26 = sim.count;
    if ((i_1 < _e26)) {
        Particle _e30 = ConstructParticle(asfloat(parts.Load2(i_1*40+0)), asfloat(parts.Load2(i_1*40+8)), asuint(parts.Load(i_1*40+16)), asfloat(parts.Load(i_1*40+20)), asfloat(parts.Load(i_1*40+24)), asuint(parts.Load(i_1*40+28)), asuint(parts.Load(i_1*40+32)), asuint(parts.Load(i_1*40+36)));
        p = _e30;
        uint _e33 = p.kind;
        if ((_e33 < FIRST_LIFE)) {
            intent.Store(8+i_1*16, asuint(NONE));
            intent.Store(12+i_1*16, asuint(NONE));
        } else {
            uint _e45 = p.id;
            uint _e50 = sim.hand.ids.x;
            if (!((_e45 == _e50))) {
                float4 _e58 = sim.hand.needle;
                if (any((_e58.zw != (0.0).xx))) {
                    float2 _e67 = p.pos;
                    float4 _e71 = sim.hand.needle;
                    const float2 _e73 = handD(_e67, _e71.xy);
                    local_1 = (length(_e73) < 0.12);
                } else {
                    local_1 = false;
                }
                bool _e78 = local_1;
                local = _e78;
            } else {
                local = true;
            }
            bool _e80 = local;
            if (_e80) {
                Particle _e83 = p;
                const bool _e84 = jellyBody(_e83, i_1);
                local_2 = !(_e84);
            } else {
                local_2 = false;
            }
            bool _e87 = local_2;
            if (_e87) {
                uint _e93 = p.kind;
                Genome _e95 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e93*224+0+0)), asuint(genomes.Load4(_e93*224+0+16)), asuint(genomes.Load4(_e93*224+0+32))), asuint(genomes.Load4(_e93*224+48)), asfloat(genomes.Load(_e93*224+64)), asfloat(genomes.Load(_e93*224+68)), asfloat(genomes.Load(_e93*224+72)), asfloat(genomes.Load(_e93*224+76)), asfloat(genomes.Load(_e93*224+80)), asfloat(genomes.Load(_e93*224+84)), asfloat(genomes.Load(_e93*224+88)), asfloat(genomes.Load(_e93*224+92)), asfloat(genomes.Load(_e93*224+96)), asfloat(genomes.Load(_e93*224+100)), asfloat(genomes.Load(_e93*224+104)), asfloat(genomes.Load(_e93*224+108)), asfloat(genomes.Load(_e93*224+112)), asfloat(genomes.Load(_e93*224+116)), asfloat(genomes.Load(_e93*224+120)), asfloat(genomes.Load(_e93*224+124)), asfloat(genomes.Load(_e93*224+128)), asfloat(genomes.Load(_e93*224+132)), asfloat(genomes.Load(_e93*224+136)), asfloat(genomes.Load(_e93*224+140)), asfloat(genomes.Load(_e93*224+144)), asfloat(genomes.Load(_e93*224+148)), asfloat(genomes.Load(_e93*224+152)), asuint(genomes.Load(_e93*224+156)), asuint(genomes.Load(_e93*224+160)), asuint(genomes.Load(_e93*224+164)), asfloat(genomes.Load(_e93*224+168)), asuint(genomes.Load(_e93*224+172)), asfloat(genomes.Load(_e93*224+176)), asfloat(genomes.Load(_e93*224+180)), asfloat(genomes.Load(_e93*224+184)), asfloat(genomes.Load(_e93*224+188)), asfloat(genomes.Load4(_e93*224+192)), asfloat(genomes.Load4(_e93*224+208)));
                const uint _e96 = ledgerGuild(_e95);
                uint _e103; ledger.InterlockedAdd(((META_DEATH + (4u * _e96)) + 3u)*4, 1u, _e103);
                uint _e105 = p.kind;
                splCause(_e105, 3u);
                uint _e109 = p.kind;
                uint _e111 = p.id;
                float2 _e113 = p.pos;
                noteSelf(EV_NEEDLE, _e109, _e111, _e113);
                uint _e117 = p.kind;
                float _e120 = asfloat(genomes.Load(124+_e117*224));
                p.energy = ((1.3 * _e120) * 0.3);
                p.kind = HUSK;
                p.age = 0.0;
                float2 _e130 = p.vel;
                p.vel = (_e130 * 0.2);
                uint _e135 = p.info;
                p.info = ((_e135 & 4294934512u) | 3u);
                uint _e143; ledger.InterlockedAdd(8756, 1u, _e143);
                Particle _e146 = p;
                {
                    Particle _value5 = _e146;
                    parts.Store2(i_1*40+0, asuint(_value5.pos));
                    parts.Store2(i_1*40+8, asuint(_value5.vel));
                    parts.Store(i_1*40+16, asuint(_value5.kind));
                    parts.Store(i_1*40+20, asuint(_value5.energy));
                    parts.Store(i_1*40+24, asuint(_value5.age));
                    parts.Store(i_1*40+28, asuint(_value5.id));
                    parts.Store(i_1*40+32, asuint(_value5.col));
                    parts.Store(i_1*40+36, asuint(_value5.info));
                }
            } else {
                float _e151 = sim.hand.suck.z;
                if ((_e151 > 0.0)) {
                    float2 _e157 = p.pos;
                    float4 _e161 = sim.hand.suck;
                    const float2 _e163 = handD(_e157, _e161.xy);
                    local_3 = (length(_e163) < 0.3);
                } else {
                    local_3 = false;
                }
                bool _e168 = local_3;
                if (_e168) {
                    float _e175 = sim.hand.suck.w;
                    if (!((_e175 > 0.0))) {
                        uint _e182 = p.id;
                        const bool _e183 = drawn(_e182);
                        local_5 = _e183;
                    } else {
                        local_5 = true;
                    }
                    bool _e185 = local_5;
                    local_4 = _e185;
                } else {
                    local_4 = false;
                }
                bool _e187 = local_4;
                if (_e187) {
                    const uint _e188 = handAt();
                    uint _e194; ledger.InterlockedAdd((_e188 + H_TAKEN)*4, 1u, _e194);
                    if ((_e194 < PIPE_TAKE)) {
                        uint o_1 = (((_e188 + H_TAKEN) + 1u) + (_e194 * PIPE_TAKE_W));
                        uint _e205 = p.kind;
                        float _e207 = p.energy;
                        float _e210 = p.age;
                        uint _e213 = p.id;
                        uint _e215 = p.col;
                        uint _e217 = p.info;
                        uint w_2[6] = Constructarray6_uint_(_e205, asuint(_e207), asuint(_e210), _e213, _e215, _e217);
                        uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
                        bool loop_init_1 = true;
                        while(true) {
                            if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
                            loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
                            if (!loop_init_1) {
                                uint _e231 = q;
                                q = (_e231 + 1u);
                            }
                            loop_init_1 = false;
                            uint _e221 = q;
                            if ((_e221 < 6u)) {
                            } else {
                                break;
                            }
                            {
                                uint _e225 = q;
                                uint _e228 = q;
                                { uint dummy_11 = 0; ledger.InterlockedExchange((o_1 + _e225)*4, w_2[min(uint(_e228), 5u)], dummy_11); }
                            }
                        }
                        uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
                        bool loop_init_2 = true;
                        while(true) {
                            if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
                            loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
                            if (!loop_init_2) {
                                uint _e268 = q_1;
                                q_1 = (_e268 + 1u);
                            }
                            loop_init_2 = false;
                            uint _e235 = q_1;
                            if ((_e235 < 2u)) {
                            } else {
                                break;
                            }
                            {
                                uint _e240 = q_1;
                                uint j = asuint(intent.Load((_e240 + 2u)*4+i_1*16));
                                uint _e248 = q_1;
                                uint _e255 = sim.count;
                                uint _e261 = asuint(parts.Load(28+min(j, (_e255 - 1u))*40));
                                uint _e264 = sim.count;
                                { uint dummy_12 = 0; ledger.InterlockedExchange(((o_1 + 6u) + _e248)*4, ((j < _e264) ? _e261 : NONE), dummy_12); }
                            }
                        }
                        uint _e271 = p.id;
                        uint _e274 = sim.seed;
                        const uint _e276 = pcg((_e271 ^ _e274));
                        s = _e276;
                        const float _e279 = rnd(s);
                        const float _e280 = rnd(s);
                        float2 _e284 = sim.world;
                        p.pos = (float2(_e279, _e280) * _e284);
                        p.kind = SILT;
                        p.energy = 0.0;
                        p.vel = (0.0).xx;
                        p.age = 0.0;
                        uint _e297 = p.info;
                        p.info = (_e297 & 4294967232u);
                        intent.Store(8+i_1*16, asuint(NONE));
                        intent.Store(12+i_1*16, asuint(NONE));
                        Particle _e310 = p;
                        {
                            Particle _value7 = _e310;
                            parts.Store2(i_1*40+0, asuint(_value7.pos));
                            parts.Store2(i_1*40+8, asuint(_value7.vel));
                            parts.Store(i_1*40+16, asuint(_value7.kind));
                            parts.Store(i_1*40+20, asuint(_value7.energy));
                            parts.Store(i_1*40+24, asuint(_value7.age));
                            parts.Store(i_1*40+28, asuint(_value7.id));
                            parts.Store(i_1*40+32, asuint(_value7.col));
                            parts.Store(i_1*40+36, asuint(_value7.info));
                        }
                    }
                }
            }
        }
        uint c_5; ledger.InterlockedOr((META_CLAIM + i_1)*4, 0, c_5);
        if ((c_5 != 0u)) {
            { uint dummy_13 = 0; ledger.InterlockedExchange((META_CLAIM + i_1)*4, 0u, dummy_13); }
            by = (c_5 - 1u);
            if (((c_5 & MEAL_CLAIM) != 0u)) {
                uint cls = ((c_5 >> 29u) & 3u);
                by = ((cls == 3u) ? NONE : ((c_5 & 536870911u) - 1u));
                act = ((cls == 3u) ? 3u : 1u);
                uint _e358 = p.kind;
                uint _e360 = p.kind;
                if (!((cls == 0u))) {
                    local_6 = (cls == 3u);
                } else {
                    local_6 = true;
                }
                bool _e372 = local_6;
                ck = (_e372 ? ((_e360 >= FIRST_LIFE) ? _e358 : NONE) : HUSK);
                if ((cls == 3u)) {
                    uint _e380 = sim.ticks;
                    bites = float(min((c_5 & 65535u), _e380));
                }
            } else {
                uint _e388 = asuint(intent.Load(0+(c_5 - 1u)*16));
                action = _e388;
                uint _e389 = action;
                act = (_e389 & 3u);
                uint _e392 = action;
                ck = ((_e392 >> 2u) & 1023u);
            }
            uint _e397 = act;
            if ((_e397 == 1u)) {
                uint _e403 = p.kind;
                uint _e404 = ck;
                local_7 = (_e403 == _e404);
            } else {
                local_7 = false;
            }
            bool _e407 = local_7;
            if (_e407) {
                uint _e409 = p.kind;
                if ((_e409 >= FIRST_LIFE)) {
                    uint _e417 = p.kind;
                    Genome _e419 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e417*224+0+0)), asuint(genomes.Load4(_e417*224+0+16)), asuint(genomes.Load4(_e417*224+0+32))), asuint(genomes.Load4(_e417*224+48)), asfloat(genomes.Load(_e417*224+64)), asfloat(genomes.Load(_e417*224+68)), asfloat(genomes.Load(_e417*224+72)), asfloat(genomes.Load(_e417*224+76)), asfloat(genomes.Load(_e417*224+80)), asfloat(genomes.Load(_e417*224+84)), asfloat(genomes.Load(_e417*224+88)), asfloat(genomes.Load(_e417*224+92)), asfloat(genomes.Load(_e417*224+96)), asfloat(genomes.Load(_e417*224+100)), asfloat(genomes.Load(_e417*224+104)), asfloat(genomes.Load(_e417*224+108)), asfloat(genomes.Load(_e417*224+112)), asfloat(genomes.Load(_e417*224+116)), asfloat(genomes.Load(_e417*224+120)), asfloat(genomes.Load(_e417*224+124)), asfloat(genomes.Load(_e417*224+128)), asfloat(genomes.Load(_e417*224+132)), asfloat(genomes.Load(_e417*224+136)), asfloat(genomes.Load(_e417*224+140)), asfloat(genomes.Load(_e417*224+144)), asfloat(genomes.Load(_e417*224+148)), asfloat(genomes.Load(_e417*224+152)), asuint(genomes.Load(_e417*224+156)), asuint(genomes.Load(_e417*224+160)), asuint(genomes.Load(_e417*224+164)), asfloat(genomes.Load(_e417*224+168)), asuint(genomes.Load(_e417*224+172)), asfloat(genomes.Load(_e417*224+176)), asfloat(genomes.Load(_e417*224+180)), asfloat(genomes.Load(_e417*224+184)), asfloat(genomes.Load(_e417*224+188)), asfloat(genomes.Load4(_e417*224+192)), asfloat(genomes.Load4(_e417*224+208)));
                    const uint _e420 = ledgerGuild(_e419);
                    uint _e427; ledger.InterlockedAdd(((META_DEATH + (4u * _e420)) + 3u)*4, 1u, _e427);
                    uint _e429 = p.kind;
                    splCause(_e429, 3u);
                    Particle _e432 = p;
                    uint _e433 = by;
                    noteBy(EV_KILL, _e432, _e433);
                    uint _e437 = p.kind;
                    float _e440 = asfloat(genomes.Load(124+_e437*224));
                    p.energy = ((1.3 * _e440) * 0.3);
                    p.kind = HUSK;
                    p.age = 0.0;
                    float2 _e450 = p.vel;
                    p.vel = (_e450 * 0.2);
                    uint _e455 = p.info;
                    p.info = ((_e455 & 4294934512u) | 3u);
                    uint _e463; ledger.InterlockedAdd(8756, 1u, _e463);
                } else {
                    uint _e465 = p.kind;
                    if ((_e465 == HUSK)) {
                        uint _e473 = p.info;
                        uint _e482; ledger.InterlockedAdd((META_ENERGY + (((_e473 & LITTER) != 0u) ? 62u : 63u))*4, 1u, _e482);
                        uint _e487 = p.info;
                        Particle _e494 = p;
                        uint _e495 = by;
                        noteBy((EV_SCAVENGE | (((_e487 & LITTER) != 0u) ? NOTE_LITTER : 0u)), _e494, _e495);
                    }
                    p.kind = SILT;
                    p.energy = 0.0;
                    p.vel = (0.0).xx;
                    p.age = 0.0;
                    uint _e507 = p.info;
                    p.info = ((_e507 & 4294967232u) | 3u);
                }
            } else {
                uint _e512 = act;
                if ((_e512 == 3u)) {
                    uint _e518 = p.kind;
                    uint _e519 = ck;
                    local_8 = (_e518 == _e519);
                } else {
                    local_8 = false;
                }
                bool _e522 = local_8;
                if (_e522) {
                    uint _e524 = p.kind;
                    if ((_e524 >= FIRST_LIFE)) {
                        float _e528 = p.energy;
                        float _e529 = bites;
                        p.energy = (_e528 - (0.5 * _e529));
                        float _e536 = p.energy;
                        Particle _e540 = p;
                        uint _e541 = by;
                        noteBy(((_e536 <= 0.0) ? EV_GRAZED : EV_BITE), _e540, _e541);
                        float _e543 = p.energy;
                        if ((_e543 <= 0.0)) {
                            uint _e551 = p.kind;
                            Genome _e553 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e551*224+0+0)), asuint(genomes.Load4(_e551*224+0+16)), asuint(genomes.Load4(_e551*224+0+32))), asuint(genomes.Load4(_e551*224+48)), asfloat(genomes.Load(_e551*224+64)), asfloat(genomes.Load(_e551*224+68)), asfloat(genomes.Load(_e551*224+72)), asfloat(genomes.Load(_e551*224+76)), asfloat(genomes.Load(_e551*224+80)), asfloat(genomes.Load(_e551*224+84)), asfloat(genomes.Load(_e551*224+88)), asfloat(genomes.Load(_e551*224+92)), asfloat(genomes.Load(_e551*224+96)), asfloat(genomes.Load(_e551*224+100)), asfloat(genomes.Load(_e551*224+104)), asfloat(genomes.Load(_e551*224+108)), asfloat(genomes.Load(_e551*224+112)), asfloat(genomes.Load(_e551*224+116)), asfloat(genomes.Load(_e551*224+120)), asfloat(genomes.Load(_e551*224+124)), asfloat(genomes.Load(_e551*224+128)), asfloat(genomes.Load(_e551*224+132)), asfloat(genomes.Load(_e551*224+136)), asfloat(genomes.Load(_e551*224+140)), asfloat(genomes.Load(_e551*224+144)), asfloat(genomes.Load(_e551*224+148)), asfloat(genomes.Load(_e551*224+152)), asuint(genomes.Load(_e551*224+156)), asuint(genomes.Load(_e551*224+160)), asuint(genomes.Load(_e551*224+164)), asfloat(genomes.Load(_e551*224+168)), asuint(genomes.Load(_e551*224+172)), asfloat(genomes.Load(_e551*224+176)), asfloat(genomes.Load(_e551*224+180)), asfloat(genomes.Load(_e551*224+184)), asfloat(genomes.Load(_e551*224+188)), asfloat(genomes.Load4(_e551*224+192)), asfloat(genomes.Load4(_e551*224+208)));
                            const uint _e554 = ledgerGuild(_e553);
                            uint _e561; ledger.InterlockedAdd(((META_DEATH + (4u * _e554)) + 3u)*4, 1u, _e561);
                            uint _e563 = p.kind;
                            splCause(_e563, 3u);
                            uint _e568 = p.kind;
                            float _e571 = asfloat(genomes.Load(124+_e568*224));
                            p.energy = (1.3 * _e571);
                            p.kind = HUSK;
                            p.age = 0.0;
                            uint _e580 = p.info;
                            p.info = (((_e580 & 4294934512u) | 3u) | LITTER);
                            uint _e590; ledger.InterlockedAdd(8752, 1u, _e590);
                        }
                    }
                } else {
                    uint _e591 = act;
                    if ((_e591 == 2u)) {
                        uint _e596 = ck;
                        local_9 = (_e596 == HUSK);
                    } else {
                        local_9 = false;
                    }
                    bool _e600 = local_9;
                    if (_e600) {
                        uint _e604 = p.kind;
                        local_10 = (_e604 == SILT);
                    } else {
                        local_10 = false;
                    }
                    bool _e608 = local_10;
                    if (_e608) {
                        p.kind = HUSK;
                        uint _e617 = asuint(intent.Load(4+(c_5 - 1u)*16));
                        p.energy = asfloat(_e617);
                        p.age = 0.0;
                        float2 _e622 = p.vel;
                        p.vel = (_e622 * 0.2);
                        uint _e627 = p.info;
                        p.info = (((_e627 & 4294934464u) | 11u) | LITTER);
                        float4 _e639 = float4(0.36, 0.3, 0.14, 1.0);
                        p.col = (uint(round(clamp(_e639[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e639[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e639[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e639[3], 0.0, 1.0) * 255.0)) << 24);
                    } else {
                        uint _e641 = act;
                        if ((_e641 == 2u)) {
                            uint _e646 = ck;
                            local_11 = (_e646 >= FIRST_LIFE);
                        } else {
                            local_11 = false;
                        }
                        bool _e650 = local_11;
                        if (_e650) {
                            uint _e654 = p.kind;
                            local_12 = (_e654 == SILT);
                        } else {
                            local_12 = false;
                        }
                        bool _e658 = local_12;
                        if (_e658) {
                            uint _e659 = action;
                            uint cr = ((_e659 >> 12u) & 3u);
                            uint _e664 = action;
                            uint gen_1 = ((_e664 >> 14u) & 4095u);
                            uint _e669 = action;
                            uint bud = ((_e669 >> 26u) & 15u);
                            uint _e675 = ck;
                            p.kind = _e675;
                            uint _e682 = asuint(intent.Load(4+(c_5 - 1u)*16));
                            p.energy = asfloat(_e682);
                            p.age = 0.0;
                            p.vel = (0.0).xx;
                            {
                                Particle mother = ConstructParticle(asfloat(parts.Load2((c_5 - 1u)*40+0)), asfloat(parts.Load2((c_5 - 1u)*40+8)), asuint(parts.Load((c_5 - 1u)*40+16)), asfloat(parts.Load((c_5 - 1u)*40+20)), asfloat(parts.Load((c_5 - 1u)*40+24)), asuint(parts.Load((c_5 - 1u)*40+28)), asuint(parts.Load((c_5 - 1u)*40+32)), asuint(parts.Load((c_5 - 1u)*40+36)));
                                float2 _e695 = p.pos;
                                toward = (_e695 - mother.pos);
                                float2 _e699 = toward;
                                float2 _e702 = sim.world;
                                float2 _e703 = toward;
                                float2 _e706 = sim.world;
                                toward = (_e699 - (_e702 * round((_e703 / _e706))));
                                float2 _e714 = toward;
                                float2 _e716 = toward;
                                float2 _e717 = toward;
                                dir = ((dot(_e716, _e717) > 1e-10) ? normalize(_e714) : float2(1.0, 0.0));
                                uint _e724 = ck;
                                Genome _e726 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e724*224+0+0)), asuint(genomes.Load4(_e724*224+0+16)), asuint(genomes.Load4(_e724*224+0+32))), asuint(genomes.Load4(_e724*224+48)), asfloat(genomes.Load(_e724*224+64)), asfloat(genomes.Load(_e724*224+68)), asfloat(genomes.Load(_e724*224+72)), asfloat(genomes.Load(_e724*224+76)), asfloat(genomes.Load(_e724*224+80)), asfloat(genomes.Load(_e724*224+84)), asfloat(genomes.Load(_e724*224+88)), asfloat(genomes.Load(_e724*224+92)), asfloat(genomes.Load(_e724*224+96)), asfloat(genomes.Load(_e724*224+100)), asfloat(genomes.Load(_e724*224+104)), asfloat(genomes.Load(_e724*224+108)), asfloat(genomes.Load(_e724*224+112)), asfloat(genomes.Load(_e724*224+116)), asfloat(genomes.Load(_e724*224+120)), asfloat(genomes.Load(_e724*224+124)), asfloat(genomes.Load(_e724*224+128)), asfloat(genomes.Load(_e724*224+132)), asfloat(genomes.Load(_e724*224+136)), asfloat(genomes.Load(_e724*224+140)), asfloat(genomes.Load(_e724*224+144)), asfloat(genomes.Load(_e724*224+148)), asfloat(genomes.Load(_e724*224+152)), asuint(genomes.Load(_e724*224+156)), asuint(genomes.Load(_e724*224+160)), asuint(genomes.Load(_e724*224+164)), asfloat(genomes.Load(_e724*224+168)), asuint(genomes.Load(_e724*224+172)), asfloat(genomes.Load(_e724*224+176)), asfloat(genomes.Load(_e724*224+180)), asfloat(genomes.Load(_e724*224+184)), asfloat(genomes.Load(_e724*224+188)), asfloat(genomes.Load4(_e724*224+192)), asfloat(genomes.Load4(_e724*224+208)));
                                const Grow _e727 = growOf(_e726);
                                uint gm = asuint(intent.Load(8+(c_5 - 1u)*16));
                                if (!(_e727.tree)) {
                                    local_13 = ((bud >> 2u) == 2u);
                                } else {
                                    local_13 = true;
                                }
                                bool _e743 = local_13;
                                if (_e743) {
                                    uint _e747 = ck;
                                    float _e750 = asfloat(genomes.Load(176+_e747*224));
                                    local_14 = (_e750 > 0.15);
                                } else {
                                    local_14 = false;
                                }
                                bool _e754 = local_14;
                                if (_e754) {
                                    uint _e757 = ck;
                                    local_15 = (_e757 == mother.kind);
                                } else {
                                    local_15 = false;
                                }
                                bool _e761 = local_15;
                                if (_e761) {
                                    uint _e766 = sim.count;
                                    local_16 = (gm < _e766);
                                } else {
                                    local_16 = false;
                                }
                                bool _e769 = local_16;
                                if (_e769) {
                                    uint _e775 = asuint(parts.Load(16+gm*40));
                                    uint _e776 = ck;
                                    local_17 = (_e775 == _e776);
                                } else {
                                    local_17 = false;
                                }
                                bool _e779 = local_17;
                                if (_e779) {
                                    float2 _e784 = asfloat(parts.Load2(0+gm*40));
                                    hd = (mother.pos - _e784);
                                    float2 _e787 = hd;
                                    float2 _e790 = sim.world;
                                    float2 _e791 = hd;
                                    float2 _e794 = sim.world;
                                    hd = (_e787 - (_e790 * round((_e791 / _e794))));
                                    float2 _e799 = hd;
                                    float2 _e800 = hd;
                                    if ((dot(_e799, _e800) > 1e-10)) {
                                        float2 _e804 = hd;
                                        const float _e808 = turnAngle(_e727, (bud & 3u), gen_1);
                                        const float2 _e812 = rot2_(normalize(_e804), (_e727.tree ? _e808 : 0.0));
                                        dir = _e812;
                                    }
                                }
                                uint _e814 = ck;
                                float _e817 = asfloat(genomes.Load(124+_e814*224));
                                const uint _e821 = roleOf(mother.info);
                                float gap = (((0.085 * _e817) * (2.0 - (0.12 * float((_e821 + cr))))) * 0.95);
                                float2 _e833 = dir;
                                const float2 _e836 = wrapPos((mother.pos + (_e833 * gap)));
                                p.pos = _e836;
                                p.vel = mother.vel;
                            }
                            const uint _e840 = newId();
                            p.id = _e840;
                            uint _e843 = ck;
                            Genome _e845 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e843*224+0+0)), asuint(genomes.Load4(_e843*224+0+16)), asuint(genomes.Load4(_e843*224+0+32))), asuint(genomes.Load4(_e843*224+48)), asfloat(genomes.Load(_e843*224+64)), asfloat(genomes.Load(_e843*224+68)), asfloat(genomes.Load(_e843*224+72)), asfloat(genomes.Load(_e843*224+76)), asfloat(genomes.Load(_e843*224+80)), asfloat(genomes.Load(_e843*224+84)), asfloat(genomes.Load(_e843*224+88)), asfloat(genomes.Load(_e843*224+92)), asfloat(genomes.Load(_e843*224+96)), asfloat(genomes.Load(_e843*224+100)), asfloat(genomes.Load(_e843*224+104)), asfloat(genomes.Load(_e843*224+108)), asfloat(genomes.Load(_e843*224+112)), asfloat(genomes.Load(_e843*224+116)), asfloat(genomes.Load(_e843*224+120)), asfloat(genomes.Load(_e843*224+124)), asfloat(genomes.Load(_e843*224+128)), asfloat(genomes.Load(_e843*224+132)), asfloat(genomes.Load(_e843*224+136)), asfloat(genomes.Load(_e843*224+140)), asfloat(genomes.Load(_e843*224+144)), asfloat(genomes.Load(_e843*224+148)), asfloat(genomes.Load(_e843*224+152)), asuint(genomes.Load(_e843*224+156)), asuint(genomes.Load(_e843*224+160)), asuint(genomes.Load(_e843*224+164)), asfloat(genomes.Load(_e843*224+168)), asuint(genomes.Load(_e843*224+172)), asfloat(genomes.Load(_e843*224+176)), asfloat(genomes.Load(_e843*224+180)), asfloat(genomes.Load(_e843*224+184)), asfloat(genomes.Load(_e843*224+188)), asfloat(genomes.Load4(_e843*224+192)), asfloat(genomes.Load4(_e843*224+208)));
                            const float3 _e846 = roleColor(_e845, cr);
                            float4 _e848 = float4(_e846, 1.0);
                            p.col = (uint(round(clamp(_e848[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e848[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e848[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e848[3], 0.0, 1.0) * 255.0)) << 24);
                            uint _e860 = asuint(parts.Load(36+(c_5 - 1u)*40));
                            p.info = ((((((gen_1 & 255u) << 16u) | (_e860 & WILL_BITS)) | (bud << 28u)) | (cr << 4u)) | 9u);
                            Particle _e873 = p;
                            noteBy(EV_BIRTH, _e873, (c_5 - 1u));
                            uint _e883 = ck;
                            float _e886 = asfloat(genomes.Load(176+_e883*224));
                            intent.Store(8+i_1*16, asuint(((_e886 > 0.15) ? (c_5 - 1u) : NONE)));
                            intent.Store(12+i_1*16, asuint(NONE));
                            uint _e897; ledger.InterlockedAdd(8, 1u, _e897);
                            uint _e902 = ck;
                            Genome _e904 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e902*224+0+0)), asuint(genomes.Load4(_e902*224+0+16)), asuint(genomes.Load4(_e902*224+0+32))), asuint(genomes.Load4(_e902*224+48)), asfloat(genomes.Load(_e902*224+64)), asfloat(genomes.Load(_e902*224+68)), asfloat(genomes.Load(_e902*224+72)), asfloat(genomes.Load(_e902*224+76)), asfloat(genomes.Load(_e902*224+80)), asfloat(genomes.Load(_e902*224+84)), asfloat(genomes.Load(_e902*224+88)), asfloat(genomes.Load(_e902*224+92)), asfloat(genomes.Load(_e902*224+96)), asfloat(genomes.Load(_e902*224+100)), asfloat(genomes.Load(_e902*224+104)), asfloat(genomes.Load(_e902*224+108)), asfloat(genomes.Load(_e902*224+112)), asfloat(genomes.Load(_e902*224+116)), asfloat(genomes.Load(_e902*224+120)), asfloat(genomes.Load(_e902*224+124)), asfloat(genomes.Load(_e902*224+128)), asfloat(genomes.Load(_e902*224+132)), asfloat(genomes.Load(_e902*224+136)), asfloat(genomes.Load(_e902*224+140)), asfloat(genomes.Load(_e902*224+144)), asfloat(genomes.Load(_e902*224+148)), asfloat(genomes.Load(_e902*224+152)), asuint(genomes.Load(_e902*224+156)), asuint(genomes.Load(_e902*224+160)), asuint(genomes.Load(_e902*224+164)), asfloat(genomes.Load(_e902*224+168)), asuint(genomes.Load(_e902*224+172)), asfloat(genomes.Load(_e902*224+176)), asfloat(genomes.Load(_e902*224+180)), asfloat(genomes.Load(_e902*224+184)), asfloat(genomes.Load(_e902*224+188)), asfloat(genomes.Load4(_e902*224+192)), asfloat(genomes.Load4(_e902*224+208)));
                            const uint _e905 = ledgerGuild(_e904);
                            uint _e910; ledger.InterlockedAdd((META_DEATH + (4u * _e905))*4, 1u, _e910);
                            uint _e911 = ck;
                            splCause(_e911, 0u);
                        }
                    }
                }
            }
            Particle _e915 = p;
            {
                Particle _value4 = _e915;
                parts.Store2(i_1*40+0, asuint(_value4.pos));
                parts.Store2(i_1*40+8, asuint(_value4.vel));
                parts.Store(i_1*40+16, asuint(_value4.kind));
                parts.Store(i_1*40+20, asuint(_value4.energy));
                parts.Store(i_1*40+24, asuint(_value4.age));
                parts.Store(i_1*40+28, asuint(_value4.id));
                parts.Store(i_1*40+32, asuint(_value4.col));
                parts.Store(i_1*40+36, asuint(_value4.info));
            }
        }
        float2 _e917 = p.pos;
        const uint _e918 = cellOf(_e917);
        uint _e920 = p.kind;
        bool alive = (_e920 >= FIRST_LIFE);
        uint _e929; countsA.InterlockedAdd((alive ? (MAX_CELLS + _e918) : _e918)*4, 1u, _e929);
        aux.Store2(i_1*8, asuint(uint2(_e918, (alive ? (_e929 | LIVE_BIT) : _e929))));
        uint _e937 = p.kind;
        if ((_e937 == STONE)) {
            uint _e941 = p.info;
            if (((_e941 & 15u) != 0u)) {
                float2 _e947 = p.pos;
                float2 u = (_e947 - (0.5).xx);
                int2 i0_ = naga_f2i32(floor(u));
                float2 t = (u - floor(u));
                uint w00_ = naga_f2u32(round(((64.0 * (1.0 - t.x)) * (1.0 - t.y))));
                uint w10_ = naga_f2u32(round(((64.0 * t.x) * (1.0 - t.y))));
                uint w01_ = naga_f2u32(round(((64.0 * (1.0 - t.x)) * t.y)));
                const uint _e987 = wrapCell(i0_.x, i0_.y);
                uint _e989; stoneGrid.InterlockedAdd(_e987*4, w00_, _e989);
                const uint _e995 = wrapCell(asint(asuint(i0_.x) + asuint(int(1))), i0_.y);
                uint _e997; stoneGrid.InterlockedAdd(_e995*4, w10_, _e997);
                const uint _e1003 = wrapCell(i0_.x, asint(asuint(i0_.y) + asuint(int(1))));
                uint _e1005; stoneGrid.InterlockedAdd(_e1003*4, w01_, _e1005);
                const uint _e1013 = wrapCell(asint(asuint(i0_.x) + asuint(int(1))), asint(asuint(i0_.y) + asuint(int(1))));
                uint _e1019; stoneGrid.InterlockedAdd(_e1013*4, (((64u - w00_) - w10_) - w01_), _e1019);
            } else {
                uint _e1023; stoneGrid.InterlockedAdd(_e918*4, 65536u, _e1023);
            }
        }
        uint _e1025 = p.kind;
        if ((_e1025 == HUSK)) {
            local_18 = HEAT_ON;
        } else {
            local_18 = false;
        }
        bool _e1032 = local_18;
        if (_e1032) {
            const uint _e1034 = heatAccAt();
            uint _e1040; ledger.InterlockedAdd(((_e1034 + MAX_CELLS) + _e918)*4, 1u, _e1040);
        }
        uint _e1042 = p.kind;
        if ((_e1042 == HUSK)) {
            uint _e1048 = p.info;
            local_19 = ((_e1048 & LITTER) != 0u);
        } else {
            local_19 = false;
        }
        bool _e1054 = local_19;
        if (_e1054) {
            uint _e1058; ledger.InterlockedAdd(8496, 1u, _e1058);
        }
        uint _e1060 = p.kind;
        if ((_e1060 >= FIRST_LIFE)) {
            uint _e1065 = p.kind;
            uint _e1070; InterlockedAdd(hist[min(uint(naga_mod(_e1065, MAXK)), 1023u)], 1u, _e1070);
            uint _e1073 = p.info;
            const uint _e1074 = roleOf(_e1073);
            uint _e1077; InterlockedAdd(roleHist[min(uint(_e1074), 2u)], 1u, _e1077);
        } else {
            uint _e1080 = p.kind;
            uint _e1088; InterlockedAdd(matterHist[min(uint(((_e1080 * MATTER_COPIES) + naga_mod(l, MATTER_COPIES))), 159u)], 1u, _e1088);
        }
    }
    GroupMemoryBarrierWithGroupSync();
    k_1 = l;
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e1129 = k_1;
            k_1 = (_e1129 + 256u);
        }
        loop_init_3 = false;
        uint _e1090 = k_1;
        if ((_e1090 < MAXK)) {
        } else {
            break;
        }
        {
            uint _e1094 = k_1;
            uint _e1096; InterlockedOr(hist[min(uint(_e1094), 1023u)], 0, _e1096);
            v = _e1096;
            uint _e1098 = k_1;
            if ((_e1098 < FIRST_LIFE)) {
                c = 0u;
                uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
                bool loop_init_4 = true;
                while(true) {
                    if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
                    loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
                    if (!loop_init_4) {
                        uint _e1117 = c;
                        c = (_e1117 + 1u);
                    }
                    loop_init_4 = false;
                    uint _e1103 = c;
                    if ((_e1103 < MATTER_COPIES)) {
                    } else {
                        break;
                    }
                    {
                        uint _e1106 = v;
                        uint _e1108 = k_1;
                        uint _e1111 = c;
                        uint _e1114; InterlockedOr(matterHist[min(uint(((_e1108 * MATTER_COPIES) + _e1111)), 159u)], 0, _e1114);
                        v = (_e1106 + _e1114);
                    }
                }
            }
            uint _e1119 = v;
            if ((_e1119 > 0u)) {
                uint _e1124 = k_1;
                uint _e1127 = v;
                uint _e1128; ledger.InterlockedAdd((META_POP + _e1124)*4, _e1127, _e1128);
            }
        }
    }
    if ((l < 3u)) {
        uint v_3; InterlockedOr(roleHist[min(uint(l), 2u)], 0, v_3);
        if ((v_3 > 0u)) {
            uint _e1143; ledger.InterlockedAdd((12u + l)*4, v_3, _e1143);
            return;
        } else {
            return;
        }
    } else {
        return;
    }
}
