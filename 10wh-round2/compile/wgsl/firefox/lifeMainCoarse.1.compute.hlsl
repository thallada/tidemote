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

struct Frond {
    float2 c;
    float2 ax;
    float L;
    float W;
};

struct Thermal {
    float perf;
    float stress;
    float x;
    bool torpid;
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

struct _atomic_compare_exchange_result_Uint_4_ {
    uint old_value;
    bool exchanged;
};

static const uint MAXK = 1024u;
static const uint FIRST_LIFE = 5u;
static const uint HUSK = 2u;
static const uint LITTER = 32768u;
static const uint CYST = 14u;
static const uint WOKE = 15u;
static const uint META_DEATH = 2064u;
static const uint STONE = 3u;
static const uint CALCIFIED = 14u;
static const uint NONE = 4294967295u;
static const uint MEAL_CLAIM = 2147483648u;
static const uint MAX_CELLS = 524288u;
static const uint META_SLOT = 16u;
static const uint META_ENERGY = 2128u;
static const uint META_DIAG = 2192u;
static const uint DIAG_STRIDE = 26u;
static const uint META_CLAIM = 2322u;
static const uint JELLY_TORN = 1073741824u;
static const uint JELLY_PIERCED = 2147483648u;
static const uint TEAR_FAST = 24u;
static const uint WILL_BITS = 251658240u;
static const uint LIFE_WG = 128u;
static const uint SPL_WORDS = 22529u;
static const uint SPL_MAP = 1u;
static const uint SPL_CAUSE = 1025u;
static const uint SPL_NC = 8u;
static const uint SPL_PAIR = 9217u;
static const uint SPL_WATCH = 64u;
static const uint HAND_WORDS = 38732u;
static const uint NOTE_WORDS = 16388u;
static const uint HEAT_ACC_WORDS = 1048644u;
static const uint NOTE_MAX = 2048u;
static const uint NOTE_W = 8u;
static const uint EV_BITE = 3u;
static const uint EV_STARVED = 6u;
static const uint EV_OLD = 7u;
static const uint EV_SCALDED = 8u;
static const uint EV_DRIED = 9u;
static const uint EV_FROZE = 10u;
static const uint EV_CYST = 11u;
static const uint EV_WOKE = 12u;
static const uint SENSE_W = 34u;
static const uint BACK = 6u;
static const uint BW = 9u;
static const uint SW = 18u;
static const bool DIAG = false;
static const bool HEAT_ON = true;
static const bool POND = true;
static const bool COARSE = true;
static const bool SUBSTEP = false;
static const bool IDLE_HAND = false;
static const bool IDLE_DRY = false;
static const bool IDLE_RAIN = false;
static const bool IDLE_DUCK = false;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer parts : register(u1);
RWByteAddressBuffer sortedFull : register(u2);
RWByteAddressBuffer intent : register(u9);
RWByteAddressBuffer genomes : register(u10);
RWByteAddressBuffer ledger : register(u11);
RWByteAddressBuffer livingList : register(u12);
RWByteAddressBuffer bondsNow : register(u15);
RWByteAddressBuffer sense : register(u24);
ByteAddressBuffer thermal : register(t18);
static uint subK = (uint)0;

float atan2z(float y, float x)
{
    bool local_140 = (bool)0;

    if ((x == 0.0)) {
        local_140 = (y == 0.0);
    } else {
        local_140 = false;
    }
    bool _e10 = local_140;
    return (_e10 ? 0.0 : atan2(y, x));
}

uint cystSlot(uint gi)
{
    return (META_DEATH + ((gi >= 3u) ? (58u + gi) : (57u + gi)));
}

uint roleOf(uint info_1)
{
    return ((info_1 >> 4u) & 3u);
}

float tearRate(uint c)
{
    return ((c < TEAR_FAST) ? 8.0 : 2.0);
}

bool sheathOf(Genome g)
{
    bool local_141 = (bool)0;

    if ((g.photo > 0.55)) {
        local_141 = (g.tail.w >= 0.5);
    } else {
        local_141 = false;
    }
    bool _e11 = local_141;
    return _e11;
}

bool pierceOf(Genome g_1)
{
    bool local_142 = (bool)0;

    if ((g_1.photo <= 0.4)) {
        local_142 = (g_1.tail.w >= 0.5);
    } else {
        local_142 = false;
    }
    bool _e11 = local_142;
    return _e11;
}

uint pcgHash(uint v)
{
    uint s_14 = ((v * 747796405u) + 2891336453u);
    uint w_2 = (((s_14 >> ((s_14 >> 28u) + 4u)) ^ s_14) * 277803737u);
    return ((w_2 >> 22u) ^ w_2);
}

uint genOf(uint info_2)
{
    return ((info_2 >> 16u) & 255u);
}

float willOf(uint info_3)
{
    return (float(((info_3 >> 24u) & 15u)) * 0.06666667);
}

uint turnOf(uint info_4)
{
    return ((info_4 >> 28u) & 3u);
}

uint orderOf(uint info_5)
{
    return (info_5 >> 30u);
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

Grow growOf(Genome g_2)
{
    uint _e2 = g_2.dev.w;
    float4 w_3 = (float4(_e2 & 0xFF, _e2 >> 8 & 0xFF, _e2 >> 16 & 0xFF, _e2 >> 24) / 255.0);
    uint every = (g_2.dev.z >> 29u);
    float curl = ((w_3.y * 2.0) - 1.0);
    const Grow grow = ConstructGrow((g_2.dev.x >= 2147483648u), lerp(0.25, 2.1, (float((g_2.dev.y >> 24u)) / 255.0)), ((every == 1u) ? 2u : every), (((curl * curl) * curl) * 0.7), min(naga_f2u32((w_3.z * 5.0)), 4u), min(naga_f2u32((w_3.w * 4.0)), 3u), float3(g_2.beat.x, (g_2.beat.y * 6.2831855), g_2.beat.z));
    return grow;
}

bool tailCell(Genome g_3, uint info_6)
{
    bool local_143 = (bool)0;
    bool local_144 = (bool)0;
    bool local_145 = (bool)0;

    if ((g_3.dev.x < 2147483648u)) {
        local_143 = (g_3.adhesion > 0.15);
    } else {
        local_143 = false;
    }
    bool _e12 = local_143;
    if (_e12) {
        local_144 = (g_3.tail.x > 0.0);
    } else {
        local_144 = false;
    }
    bool _e20 = local_144;
    if (_e20) {
        const uint _e23 = orderOf(info_6);
        local_145 = (_e23 == 2u);
    } else {
        local_145 = false;
    }
    bool _e27 = local_145;
    return _e27;
}

Grow growAt(Genome g_4, uint info_7)
{
    Grow gr = (Grow)0;

    const Grow _e2 = growOf(g_4);
    gr = _e2;
    const bool _e4 = tailCell(g_4, info_7);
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

float turnAngle(Grow gr_1, uint turn, uint gen)
{
    bool local_146 = (bool)0;

    if ((gr_1.pattern == 4u)) {
        local_146 = ((gen & 1u) == 1u);
    } else {
        local_146 = false;
    }
    bool _e16 = local_146;
    float curl_1 = (_e16 ? -(gr_1.curl) : gr_1.curl);
    float side = (float((turn == 1u)) - float((turn == 2u)));
    return (curl_1 + ((side * gr_1.angle) * ((gr_1.pattern == 3u) ? 0.5 : 1.0)));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint growWants(Grow gr_2, uint gen_1, uint order)
{
    bool local_147 = (bool)0;
    bool local_148 = (bool)0;

    if (!((gr_2.every == 0u))) {
        local_147 = (order >= gr_2.depth);
    } else {
        local_147 = true;
    }
    bool _e12 = local_147;
    if (!(_e12)) {
        local_148 = (naga_mod(gen_1, gr_2.every) != 0u);
    } else {
        local_148 = true;
    }
    bool _e21 = local_148;
    if (_e21) {
        return 1u;
    }
    switch(gr_2.pattern) {
        case 1u: {
            return 3u;
        }
        case 2u: {
            return 7u;
        }
        case 3u: {
            return 6u;
        }
        default: {
            return ((naga_mod(naga_div(gen_1, gr_2.every), 2u) == 0u) ? 3u : 5u);
        }
    }
}

float2 rot2_(float2 v_1, float a)
{
    float c_4 = cos(a);
    float s_15 = sin(a);
    return float2(((c_4 * v_1.x) - (s_15 * v_1.y)), ((s_15 * v_1.x) + (c_4 * v_1.y)));
}

float tideAt(float2 p, float2 world, float t, float4 w[4], float4 ph)
{
    float s_1 = 0.0;
    float n = 0.0;
    uint k_4 = 0u;

    float2 u = ((p / world) * 6.2831855);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e49 = k_4;
            k_4 = (_e49 + 1u);
        }
        loop_init = false;
        uint _e14 = k_4;
        if ((_e14 < 4u)) {
        } else {
            break;
        }
        {
            float _e17 = s_1;
            uint _e18 = k_4;
            uint _e21 = k_4;
            uint _e26 = k_4;
            uint _e32 = k_4;
            uint _e37 = k_4;
            s_1 = (_e17 + (w[min(uint(_e18), 3u)].w * sin(((((w[min(uint(_e21), 3u)].x * u.x) + (w[min(uint(_e26), 3u)].y * u.y)) + (w[min(uint(_e32), 3u)].z * t)) + ph[min(uint(_e37), 3u)]))));
            float _e43 = n;
            uint _e44 = k_4;
            n = (_e43 + w[min(uint(_e44), 3u)].w);
        }
    }
    float _e51 = s_1;
    float _e54 = n;
    return smoothstep(0.35, 1.9, ((_e51 * 2.7) / max(_e54, 0.001)));
}

float duckHash(float x_1)
{
    float p_1 = (float)0;

    p_1 = frac((x_1 * 0.1031));
    float _e5 = p_1;
    float _e6 = p_1;
    p_1 = (_e5 * (_e6 + 33.33));
    float _e10 = p_1;
    float _e11 = p_1;
    float _e12 = p_1;
    p_1 = (_e10 * (_e11 + _e12));
    float _e15 = p_1;
    return frac(_e15);
}

Frond ConstructFrond(float2 arg0, float2 arg1, float arg2, float arg3) {
    Frond ret = (Frond)0;
    ret.c = arg0;
    ret.ax = arg1;
    ret.L = arg2;
    ret.W = arg3;
    return ret;
}

Frond frondOf(float4 lf, float4 lb, int k_5)
{
    Frond f = (Frond)0;

    float2 ax = float2(cos(lb.x), sin(lb.x));
    f = ConstructFrond(lf.xy, ax, lf.z, (lf.z * lb.z));
    if ((k_5 == int(0))) {
        Frond _e17 = f;
        const Frond frond = _e17;
        return frond;
    }
    float2 node = (lf.xy - ((ax * 0.7) * lf.z));
    float fk_2 = float(k_5);
    float side_1 = ((k_5 == int(2)) ? -1.0 : 1.0);
    const float _e34 = duckHash((lb.y + (fk_2 * 3.1)));
    float back = (side_1 * ((0.5 + (0.6 * _e34)) + ((k_5 == int(3)) ? 0.5 : 0.0)));
    const float2 _e47 = rot2_(-(ax), back);
    const float _e53 = duckHash((lb.y + (fk_2 * 5.7)));
    const float _e60 = duckHash((lb.y + 9.3));
    float L = (lf.z * ((k_5 == int(3)) ? lerp(0.25, 0.4, _e60) : lerp(0.45, 0.85, _e53)));
    f.ax = _e47;
    f.L = L;
    const float _e77 = duckHash((lb.y + (fk_2 * 7.9)));
    f.W = ((L * lb.z) * lerp(0.9, 1.05, _e77));
    f.c = (node + ((_e47 * 0.72) * L));
    Frond _e87 = f;
    const Frond frond_1 = _e87;
    return frond_1;
}

float3 frondAt(float2 p_2, Frond f_1, float2 world_1)
{
    float2 d = (float2)0;

    d = (p_2 - f_1.c);
    float2 _e6 = d;
    float2 _e7 = d;
    d = (_e6 - (world_1 * round((_e7 / world_1))));
    float2 _e12 = d;
    float x_17 = (dot(_e12, f_1.ax) / f_1.L);
    float _e20 = d.y;
    float _e25 = d.x;
    float y_5 = (((f_1.ax.x * _e20) - (f_1.ax.y * _e25)) / f_1.L);
    float r_8 = length(float2(x_17, ((y_5 * f_1.L) / (f_1.W * (1.0 + (0.12 * clamp(x_17, -1.0, 1.0)))))));
    return float3(x_17, y_5, ((r_8 - 1.0) * f_1.W));
}

int naga_f2i32(float value) {
    return int(clamp(value, -2147483600.0, 2147483500.0));
}

float duckShade(float2 p_3, float4 lf_1, float4 lb_1, float2 world_2)
{
    float sh = 0.0;
    int k_6 = int(0);

    if ((lf_1.w <= 0.0)) {
        return 0.0;
    }
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            int _e28 = k_6;
            k_6 = asint(asuint(_e28) + asuint(int(1)));
        }
        loop_init_1 = false;
        int _e12 = k_6;
        if ((_e12 <= naga_f2i32(lb_1.w))) {
        } else {
            break;
        }
        {
            int _e16 = k_6;
            const Frond _e17 = frondOf(lf_1, lb_1, _e16);
            const float3 _e18 = frondAt(p_3, _e17, world_2);
            float _e19 = sh;
            sh = max(_e19, (1.0 - smoothstep(-1.2, 1.2, _e18.z)));
        }
    }
    float _e31 = sh;
    return (lf_1.w * _e31);
}

float3 naga_mod(float3 lhs, float3 rhs) {
    return lhs - rhs * trunc(lhs / rhs);
}

float3 hsl2rgb(float h, float s_2, float l)
{
    float3 k_28 = naga_mod((float3(0.0, 8.0, 4.0) + ((h * 12.0)).xxx), (12.0).xxx);
    float a_5 = (s_2 * min(l, (1.0 - l)));
    return ((l).xxx - (a_5 * clamp(min((k_28 - (3.0).xxx), ((9.0).xxx - k_28)), (-1.0).xxx, (1.0).xxx)));
}

float3 roleColor(Genome g_5, uint r)
{
    const float3 _e18 = hsl2rgb(frac(((g_5.hue + (float(r) * g_5.roleHue)) + 1.0)), g_5.sat, (g_5.lum * (1.0 - (0.08 * float(r)))));
    return _e18;
}

float thermoOf(Genome g_6)
{
    return (float((g_6.dev.w & 255u)) / 255.0);
}

Thermal ConstructThermal(float arg0, float arg1, float arg2, bool arg3) {
    Thermal ret = (Thermal)0;
    ret.perf = arg0;
    ret.stress = arg1;
    ret.x = arg2;
    ret.torpid = arg3;
    return ret;
}

Thermal thermalState(Genome g_7, float t_1, float specBonus, float torporAt, float flat, float warm)
{
    float x_18 = ((t_1 - g_7.topt) / max(g_7.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_7.tol - 2.0) / 13.0), 0.0, 1.0))));
    float y_6 = ((x_18 > 0.0) ? (max((x_18 - flat), 0.0) / warm) : min((x_18 + flat), 0.0));
    bool torpid = (x_18 < -(torporAt));
    const Thermal thermal_1 = ConstructThermal((torpid ? 0.0 : (peak * exp((-(y_6) * y_6)))), smoothstep(0.3, 0.9, abs(x_18)), x_18, torpid);
    return thermal_1;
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

bool watched(float2 pos_1)
{
    float2 d_1 = (float2)0;
    bool local_149 = (bool)0;
    bool local_150 = (bool)0;

    float4 _e3 = sim.watch;
    d_1 = (pos_1 - _e3.xy);
    float2 _e7 = d_1;
    float2 _e10 = sim.world;
    float2 _e11 = d_1;
    float2 _e14 = sim.world;
    d_1 = (_e7 - (_e10 * floor((_e11 / _e14))));
    float _e22 = sim.watch.z;
    if ((_e22 > 0.0)) {
        float _e28 = d_1.x;
        float _e32 = sim.watch.z;
        local_149 = (_e28 < _e32);
    } else {
        local_149 = false;
    }
    bool _e35 = local_149;
    if (_e35) {
        float _e39 = d_1.y;
        float _e43 = sim.watch.w;
        local_150 = (_e39 < _e43);
    } else {
        local_150 = false;
    }
    bool _e46 = local_150;
    return _e46;
}

uint pcg(uint v_2)
{
    uint s_16 = ((v_2 * 747796405u) + 2891336453u);
    uint w_4 = (((s_16 >> ((s_16 >> 28u) + 4u)) ^ s_16) * 277803737u);
    return ((w_4 >> 22u) ^ w_4);
}

void note(uint ev, uint kind_1, uint id, float2 pos_2, uint ak, uint aid, float2 apos)
{
    bool local_151 = (bool)0;
    bool local_152 = (bool)0;

    const bool _e7 = watched(pos_2);
    if (!(!(_e7))) {
        uint _e15 = sim.watchEv.x;
        local_151 = ((_e15 & (1u << (ev & 31u))) == 0u);
    } else {
        local_151 = true;
    }
    bool _e24 = local_151;
    if (_e24) {
        return;
    }
    if (((ev & 31u) == EV_BITE)) {
        uint _e33 = sim.tick;
        const uint _e37 = pcg((id ^ (_e33 * 2654435761u)));
        uint _e41 = sim.watchEv.y;
        local_152 = (_e37 > _e41);
    } else {
        local_152 = false;
    }
    bool _e44 = local_152;
    if (_e44) {
        return;
    }
    const uint _e45 = noteAt();
    uint _e51; ledger.InterlockedAdd(_e45*4, 1u, _e51);
    uint o_3 = ((_e45 + 4u) + (naga_mod(_e51, NOTE_MAX) * NOTE_W));
    { uint dummy = 0; ledger.InterlockedExchange(o_3*4, ((ev | ((kind_1 & 1023u) << 5u)) | ((ak & 1023u) << 15u)), dummy); }
    { uint dummy_1 = 0; ledger.InterlockedExchange((o_3 + 1u)*4, id, dummy_1); }
    { uint dummy_2 = 0; ledger.InterlockedExchange((o_3 + 2u)*4, aid, dummy_2); }
    { uint dummy_3 = 0; ledger.InterlockedExchange((o_3 + 3u)*4, asuint(pos_2.x), dummy_3); }
    { uint dummy_4 = 0; ledger.InterlockedExchange((o_3 + 4u)*4, asuint(pos_2.y), dummy_4); }
    uint _e95 = sim.tick;
    { uint dummy_5 = 0; ledger.InterlockedExchange((o_3 + 5u)*4, _e95, dummy_5); }
    { uint dummy_6 = 0; ledger.InterlockedExchange((o_3 + 6u)*4, asuint(apos.x), dummy_6); }
    { uint dummy_7 = 0; ledger.InterlockedExchange((o_3 + 7u)*4, asuint(apos.y), dummy_7); }
    return;
}

void noteSelf(uint ev_1, uint kind_2, uint id_1, float2 pos_3)
{
    note(ev_1, kind_2, id_1, pos_3, 0u, NONE, pos_3);
    return;
}

bool ridden(uint id_2)
{
    uint lo = 0u;
    uint hi = (uint)0;
    bool local_153 = (bool)0;

    const uint _e1 = handAt();
    uint b_4 = (_e1 + 34635u);
    uint _e6; ledger.InterlockedOr(b_4*4, 0, _e6);
    uint n_3 = min(_e6, 4096u);
    hi = n_3;
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        uint _e12 = lo;
        uint _e13 = hi;
        if ((_e12 < _e13)) {
        } else {
            break;
        }
        {
            uint _e15 = lo;
            uint _e16 = hi;
            uint mid = naga_div((_e15 + _e16), 2u);
            uint _e25; ledger.InterlockedOr(((b_4 + 1u) + mid)*4, 0, _e25);
            if ((_e25 < id_2)) {
                lo = (mid + 1u);
            } else {
                hi = mid;
            }
        }
    }
    uint _e29 = lo;
    if ((_e29 < n_3)) {
        uint _e36 = lo;
        uint _e39; ledger.InterlockedOr(((b_4 + 1u) + _e36)*4, 0, _e39);
        local_153 = (_e39 == id_2);
    } else {
        local_153 = false;
    }
    bool _e42 = local_153;
    return _e42;
}

bool drawn(uint id_3)
{
    uint lo_1 = 0u;
    uint hi_1 = (uint)0;
    bool local_154 = (bool)0;

    uint n_4 = sim.hand.ids.w;
    const uint _e6 = handAt();
    hi_1 = n_4;
    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        uint _e10 = lo_1;
        uint _e11 = hi_1;
        if ((_e10 < _e11)) {
        } else {
            break;
        }
        {
            uint _e13 = lo_1;
            uint _e14 = hi_1;
            uint mid_1 = naga_div((_e13 + _e14), 2u);
            uint _e21; ledger.InterlockedOr((_e6 + mid_1)*4, 0, _e21);
            if ((_e21 < id_3)) {
                lo_1 = (mid_1 + 1u);
            } else {
                hi_1 = mid_1;
            }
        }
    }
    uint _e25 = lo_1;
    if ((_e25 < n_4)) {
        uint _e30 = lo_1;
        uint _e33; ledger.InterlockedOr((_e6 + _e30)*4, 0, _e33);
        local_154 = (_e33 == id_3);
    } else {
        local_154 = false;
    }
    bool _e36 = local_154;
    return _e36;
}

uint heatAccAt()
{
    return (((NagaBufferLengthRW(ledger) - 0) / 4) - HEAT_ACC_WORDS);
}

void splCause(uint k_7, uint c_1)
{
    const uint _e3 = splBase();
    uint _e12; ledger.InterlockedAdd((((_e3 + SPL_CAUSE) + (k_7 * SPL_NC)) + c_1)*4, 1u, _e12);
    return;
}

void splPair(uint h_1, uint q, bool won_1)
{
    bool local_155 = (bool)0;

    const uint _e3 = splBase();
    uint wh; ledger.InterlockedOr(((_e3 + SPL_MAP) + h_1)*4, 0, wh);
    uint wq; ledger.InterlockedOr(((_e3 + SPL_MAP) + q)*4, 0, wq);
    if (!((wh == 0u))) {
        local_155 = (wq == 0u);
    } else {
        local_155 = true;
    }
    bool _e24 = local_155;
    if (_e24) {
        return;
    }
    uint o_4 = ((_e3 + SPL_PAIR) + (((((wh - 1u) * SPL_WATCH) + wq) - 1u) * 2u));
    uint _e40; ledger.InterlockedAdd(o_4*4, 1u, _e40);
    if (won_1) {
        uint _e46; ledger.InterlockedAdd((o_4 + 1u)*4, 1u, _e46);
        return;
    } else {
        return;
    }
}

float sGet(uint o)
{
    uint _e3 = asuint(sense.Load(o*4));
    return asfloat(_e3);
}

float2 sGet2_(uint o_1)
{
    uint _e3 = asuint(sense.Load(o_1*4));
    uint _e9 = asuint(sense.Load((o_1 + 1u)*4));
    return float2(asfloat(_e3), asfloat(_e9));
}

uint2 bondsOf(uint i)
{
    uint _e5 = asuint(bondsNow.Load((i * BW)*4));
    uint _e12 = asuint(bondsNow.Load(((i * BW) + 1u)*4));
    return uint2(_e5, _e12);
}

uint subAt(uint i_1)
{
    uint _e4 = sim.count;
    return ((BW * _e4) + (SW * i_1));
}

uint subMark(uint i_2)
{
    uint _e4 = sim.count;
    return ((27u * _e4) + i_2);
}

bool subMoved(uint x_2)
{
    bool local_156 = (bool)0;

    uint _e3 = sim.count;
    if ((x_2 < _e3)) {
        const uint _e8 = subMark(x_2);
        uint _e10 = asuint(bondsNow.Load(_e8*4));
        uint _e13 = sim.frame;
        local_156 = (_e10 == (_e13 + 1u));
    } else {
        local_156 = false;
    }
    bool _e18 = local_156;
    return _e18;
}

float4 subWords(uint o_2)
{
    uint _e3 = asuint(bondsNow.Load(o_2*4));
    uint _e8 = asuint(bondsNow.Load((o_2 + 1u)*4));
    uint _e13 = asuint(bondsNow.Load((o_2 + 2u)*4));
    uint _e18 = asuint(bondsNow.Load((o_2 + 3u)*4));
    return asfloat(uint4(_e3, _e8, _e13, _e18));
}

uint subSlot(uint x_3, uint k_8)
{
    const uint _e2 = subAt(x_3);
    return ((_e2 + 10u) + (4u * (k_8 & 1u)));
}

float4 subState(uint x_4, uint k_9)
{
    const uint _e2 = subSlot(x_4, k_9);
    const float4 _e3 = subWords(_e2);
    return _e3;
}

uint backOf(uint i_3, uint k_10)
{
    uint _e9 = asuint(bondsNow.Load((((i_3 * BW) + 2u) + k_10)*4));
    return _e9;
}

uint backN(uint i_4)
{
    const uint _e2 = backOf(i_4, 0u);
    return min(_e2, BACK);
}

bool holdsBack(uint j_1, uint i_5)
{
    bool local_157 = (bool)0;
    bool r_1 = (bool)0;
    uint k_11 = 0u;
    bool local_158 = (bool)0;

    const uint2 _e2 = bondsOf(j_1);
    const uint _e3 = backN(j_1);
    if (!((_e2.x == i_5))) {
        local_157 = (_e2.y == i_5);
    } else {
        local_157 = true;
    }
    bool _e12 = local_157;
    r_1 = _e12;
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e30 = k_11;
            k_11 = (_e30 + 1u);
        }
        loop_init_2 = false;
        uint _e16 = k_11;
        if ((_e16 < _e3)) {
        } else {
            break;
        }
        {
            bool _e18 = r_1;
            if (!(_e18)) {
                uint _e23 = k_11;
                const uint _e25 = backOf(j_1, (1u + _e23));
                local_158 = (_e25 == i_5);
            } else {
                local_158 = true;
            }
            bool _e28 = local_158;
            r_1 = _e28;
        }
    }
    bool _e32 = r_1;
    return _e32;
}

float rnd(inout uint s_3)
{
    uint _e1 = s_3;
    const uint _e2 = pcg(_e1);
    s_3 = _e2;
    uint _e3 = s_3;
    return (float((_e3 >> 8u)) / 16777216.0);
}

float sdot(uint a_1, uint b_1)
{
    return (float(dot(int4(a_1, a_1 >> 8, a_1 >> 16, a_1 >> 24) << 24 >> 24, int4(b_1, b_1 >> 8, b_1 >> 16, b_1 >> 24) << 24 >> 24)) * 6.200012e-5);
}

float gauss(inout uint s_4)
{
    const float _e1 = rnd(s_4);
    const float _e2 = rnd(s_4);
    const float _e4 = rnd(s_4);
    return ((((_e1 + _e2) + _e4) - 1.5) * 2.0);
}

float4 g4_(inout uint s_5)
{
    const float _e1 = gauss(s_5);
    const float _e2 = gauss(s_5);
    const float _e3 = gauss(s_5);
    const float _e4 = gauss(s_5);
    return float4(_e1, _e2, _e3, _e4);
}

float4 r4_(inout uint s_6)
{
    const float _e1 = rnd(s_6);
    const float _e2 = rnd(s_6);
    const float _e3 = rnd(s_6);
    const float _e4 = rnd(s_6);
    return ((float4(_e1, _e2, _e3, _e4) * 2.0) - (1.0).xxxx);
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint cellOf(float2 p_4)
{
    uint2 _e3 = sim.grid;
    int2 g_14 = int2(_e3);
    int2 c_5 = clamp(naga_f2i32(floor(p_4)), (int(0)).xx, asint(asuint(g_14) - asuint((int(1)).xx)));
    uint _e18 = sim.grid.x;
    return ((uint(c_5.y) * _e18) + uint(c_5.x));
}

float2 handD(float2 p_5, float2 c_2)
{
    float2 d_2 = (float2)0;

    d_2 = (p_5 - c_2);
    float2 _e4 = d_2;
    float2 _e7 = sim.world;
    float2 _e8 = d_2;
    float2 _e11 = sim.world;
    d_2 = (_e4 - (_e7 * round((_e8 / _e11))));
    float2 _e16 = d_2;
    return _e16;
}

float disc(float2 d_3, float r_2)
{
    return (1.0 - smoothstep((0.94 * r_2), r_2, length(d_3)));
}

float2 discSlope(float2 d_4, float r_3)
{
    float l_3 = length(d_4);
    float u_1 = clamp(((l_3 - (0.94 * r_3)) / (0.06 * r_3)), 0.0, 1.0);
    return ((-(d_4) / (max(l_3, 1e-6)).xx) * (((6.0 * u_1) * (1.0 - u_1)) / max((0.06 * r_3), 1e-6)));
}

float needleW(float s_7)
{
    return (0.45 * pow(clamp((s_7 / 3.0), 0.0, 1.0), 0.6));
}

float lampLight(float2 p_6, float l_1)
{
    bool local_159 = (bool)0;

    float4 lp = sim.hand.lamp;
    if (true) {
        local_159 = (lp.w == 0.0);
    } else {
        local_159 = true;
    }
    bool _e15 = local_159;
    if (_e15) {
        return l_1;
    }
    const float2 _e18 = handD(p_6, lp.xy);
    const float _e20 = disc(_e18, lp.z);
    float b_5 = (lp.w * _e20);
    return ((b_5 > 0.0) ? (l_1 + b_5) : (l_1 * (1.0 + b_5)));
}

bool cutAcross(float2 p_7, float2 d_5)
{
    bool local_160 = (bool)0;
    bool local_161 = (bool)0;

    float w_5 = sim.hand.more.y;
    if (true) {
        local_160 = (w_5 <= 0.0);
    } else {
        local_160 = true;
    }
    bool _e15 = local_160;
    if (_e15) {
        return false;
    }
    float4 _e20 = sim.hand.cut;
    const float2 _e22 = handD(_e20.xy, p_7);
    float4 _e26 = sim.hand.cut;
    float4 _e31 = sim.hand.cut;
    const float2 _e33 = handD(_e26.zw, _e31.xy);
    float c0_ = ((_e22.x * d_5.y) - (_e22.y * d_5.x));
    float c1_ = (((_e22.x + _e33.x) * d_5.y) - ((_e22.y + _e33.y) * d_5.x));
    float c2_ = ((-(_e22.x) * _e33.y) + (_e22.y * _e33.x));
    float c3_ = (((d_5.x - _e22.x) * _e33.y) - ((d_5.y - _e22.y) * _e33.x));
    if (((c0_ * c1_) < 0.0)) {
        local_161 = ((c2_ * c3_) < 0.0);
    } else {
        local_161 = false;
    }
    bool _e80 = local_161;
    if (_e80) {
        return true;
    }
    float t0_ = clamp((dot(-(_e22), _e33) / max(dot(_e33, _e33), 1e-8)), 0.0, 1.0);
    float t1_ = clamp((dot((d_5 - _e22), _e33) / max(dot(_e33, _e33), 1e-8)), 0.0, 1.0);
    float s0_ = clamp((dot(_e22, d_5) / max(dot(d_5, d_5), 1e-8)), 0.0, 1.0);
    float s1_ = clamp((dot((_e22 + _e33), d_5) / max(dot(d_5, d_5), 1e-8)), 0.0, 1.0);
    float m_3 = min(min(length((_e22 + (_e33 * t0_))), length(((_e22 + (_e33 * t1_)) - d_5))), min(length((_e22 - (d_5 * s0_))), length(((_e22 + _e33) - (d_5 * s1_)))));
    return (m_3 < w_5);
}

float2 suckFlow(uint id_4, float2 p_8, float h_2)
{
    bool local_162 = (bool)0;
    float v_3 = 0.0;
    bool local_163 = (bool)0;
    bool local_164 = (bool)0;
    bool local_165 = (bool)0;

    float4 sk = sim.hand.suck;
    if (true) {
        local_162 = (sk.z <= 0.0);
    } else {
        local_162 = true;
    }
    bool _e16 = local_162;
    if (_e16) {
        return (0.0).xx;
    }
    const float2 _e20 = handD(sk.xy, p_8);
    float l_4 = length(_e20);
    if ((sk.w > 0.0)) {
        local_163 = (l_4 < sk.z);
    } else {
        local_163 = false;
    }
    bool _e32 = local_163;
    if (_e32) {
        v_3 = sk.w;
    } else {
        uint _e38 = sim.hand.ids.w;
        if ((_e38 > 0u)) {
            local_164 = (l_4 < (sk.z + 2.0));
        } else {
            local_164 = false;
        }
        bool _e48 = local_164;
        if (_e48) {
            const bool _e51 = drawn(id_4);
            local_165 = _e51;
        } else {
            local_165 = false;
        }
        bool _e53 = local_165;
        if (_e53) {
            v_3 = 6.0;
        }
    }
    float _e59 = v_3;
    return ((_e20 / (max(l_4, 0.0001)).xx) * min((_e59 * h_2), l_4));
}

float2 wakeFlow(float2 p_9)
{
    bool local_166 = (bool)0;
    float2 v_4 = (0.0).xx;
    uint k_12 = 0u;

    float R = sim.hand.wake.x;
    if (true) {
        local_166 = (R <= 0.0);
    } else {
        local_166 = true;
    }
    bool _e14 = local_166;
    if (_e14) {
        return (0.0).xx;
    }
    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e43 = k_12;
            k_12 = (_e43 + 1u);
        }
        loop_init_3 = false;
        uint _e22 = k_12;
        if ((_e22 < 20u)) {
        } else {
            break;
        }
        {
            uint _e28 = k_12;
            float4 e_6 = sim.hand.eddies[_e28];
            const float2 _e32 = handD(p_9, e_6.xy);
            float2 _e33 = v_4;
            v_4 = (_e33 + (e_6.zw * ((R * R) / (dot(_e32, _e32) + (R * R)))));
        }
    }
    float2 _e45 = v_4;
    return _e45;
}

float2 needlePush(float2 p_10)
{
    bool local_167 = (bool)0;
    bool local_168 = (bool)0;

    float4 nd = sim.hand.needle;
    float L_1 = length(nd.zw);
    if ((L_1 <= 0.0)) {
        return (0.0).xx;
    }
    float2 ax_1 = (nd.zw / (L_1).xx);
    float2 pp = float2(-(ax_1.y), ax_1.x);
    const float2 _e19 = handD(p_10, nd.xy);
    float s_17 = dot(_e19, ax_1);
    if ((s_17 > L_1)) {
        return (0.0).xx;
    }
    float lat = dot(_e19, pp);
    float _e29 = sim.hand.more.y;
    if ((_e29 > 0.0)) {
        float4 _e36 = sim.hand.cut;
        const float2 _e38 = handD(nd.xy, _e36.xy);
        float was = (lat + dot(_e38, pp));
        if (((was * lat) < 0.0)) {
            float sc = ((s_17 + dot(_e38, ax_1)) - ((was / (was - lat)) * dot(_e38, ax_1)));
            if ((sc >= 0.0)) {
                local_167 = (sc <= L_1);
            } else {
                local_167 = false;
            }
            bool _e57 = local_167;
            if (_e57) {
                local_168 = (s_17 >= 0.0);
            } else {
                local_168 = false;
            }
            bool _e63 = local_168;
            if (_e63) {
                const float _e65 = needleW(s_17);
                return (pp * ((float(sign(was)) * (_e65 + 0.06)) - lat));
            }
        }
    }
    float2 q_1 = (_e19 - (ax_1 * clamp(s_17, 0.0, L_1)));
    float l_5 = length(q_1);
    const float _e78 = needleW(clamp(s_17, 0.0, L_1));
    float w_6 = (_e78 + 0.06);
    if ((l_5 >= w_6)) {
        return (0.0).xx;
    }
    float2 side_2 = ((l_5 > 1e-5) ? (q_1 / (max(l_5, 1e-9)).xx) : (pp * float(sign((lat + 1e-9)))));
    return (side_2 * (w_6 - l_5));
}

float2 rodPush(float2 p_11)
{
    bool local_169 = (bool)0;
    bool local_170 = (bool)0;

    float R_1 = sim.hand.more.x;
    if ((R_1 <= 0.0)) {
        return (0.0).xx;
    }
    float4 _e13 = sim.hand.rod;
    const float2 _e15 = handD(p_11, _e13.xy);
    float4 _e19 = sim.hand.rod;
    float4 _e24 = sim.hand.rod;
    const float2 _e26 = handD(_e19.xy, _e24.zw);
    float w_7 = (R_1 + 0.04);
    float ml = dot(_e26, _e26);
    if ((ml > 1e-10)) {
        float2 b_6 = (_e15 + _e26);
        float t_6 = (dot(b_6, _e26) / ml);
        float2 side_3 = (b_6 - (_e26 * t_6));
        float sl = length(side_3);
        if ((t_6 > 0.0)) {
            local_169 = (t_6 < 1.0);
        } else {
            local_169 = false;
        }
        bool _e45 = local_169;
        if (_e45) {
            local_170 = (sl < R_1);
        } else {
            local_170 = false;
        }
        bool _e50 = local_170;
        if (_e50) {
            float2 u_2 = ((sl > 1e-5) ? (side_3 / (sl).xx) : ((float2(-(_e26.y), _e26.x) * rsqrt(ml)) * float(sign(((frac(dot(p_11, float2(12.9898, 78.233))) - 0.5) + 1e-6)))));
            return (u_2 * (w_7 - sl));
        }
    }
    float l_6 = length(_e15);
    if ((l_6 >= w_7)) {
        return (0.0).xx;
    }
    return ((l_6 > 1e-5) ? ((_e15 / (max(l_6, 1e-9)).xx) * (w_7 - l_6)) : float2(w_7, 0.0));
}

float2 handPush(float2 p_12)
{
    if (IDLE_HAND) {
        return (0.0).xx;
    }
    const float2 _e4 = needlePush(p_12);
    const float2 _e5 = rodPush(p_12);
    return (_e4 + _e5);
}

float2 dropFlow(float2 p_13)
{
    float2 v_5 = (0.0).xx;
    uint k_13 = 0u;
    bool local_171 = (bool)0;
    bool local_172 = (bool)0;
    float2 d_6 = (float2)0;

    uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
        loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
        if (!loop_init_4) {
            uint _e91 = k_13;
            k_13 = (_e91 + 1u);
        }
        loop_init_4 = false;
        uint _e6 = k_13;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_13;
            float4 dr = sim.drops[_e11];
            float _e16 = sim.time;
            float age_1 = (_e16 - dr.z);
            if ((dr.w > 0.0)) {
                local_171 = (age_1 > 0.0);
            } else {
                local_171 = false;
            }
            bool _e27 = local_171;
            if (_e27) {
                local_172 = (age_1 < 5.0);
            } else {
                local_172 = false;
            }
            bool _e33 = local_172;
            if (_e33) {
                d_6 = (p_13 - dr.xy);
                float2 _e37 = d_6;
                float2 _e40 = sim.world;
                float2 _e41 = d_6;
                float2 _e44 = sim.world;
                d_6 = (_e37 - (_e40 * round((_e41 / _e44))));
                float2 _e49 = d_6;
                float r_9 = length(_e49);
                float x_19 = ((r_9 - (age_1 * 7.0)) / 2.5);
                float _e59 = sim.world.x;
                float _e63 = sim.world.y;
                float fade = (1.0 - smoothstep(0.3, 0.45, (r_9 / min(_e59, _e63))));
                float2 _e71 = v_5;
                float2 _e72 = d_6;
                v_5 = (_e71 + ((_e72 / (max(r_9, 0.001)).xx) * (((dr.w * exp((-(x_19) * x_19))) * (1.0 - (age_1 / 5.0))) * fade)));
            }
        }
    }
    float2 _e93 = v_5;
    return _e93;
}

typedef float ret_Constructarray4_float_[4];
ret_Constructarray4_float_ Constructarray4_float_(float arg0, float arg1, float arg2, float arg3) {
    float ret[4] = { arg0, arg1, arg2, arg3 };
    return ret;
}

float2 openFlow(float2 p_14)
{
    float2 v_6 = (0.0).xx;
    float wph[4] = (float[4])0;
    uint k_14 = 0u;

    float _e6 = sim.wph0_;
    float _e9 = sim.wph1_;
    float _e12 = sim.wph2_;
    float _e15 = sim.wph3_;
    wph = Constructarray4_float_(_e6, _e9, _e12, _e15);
    uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
        loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e61 = k_14;
            k_14 = (_e61 + 1u);
        }
        loop_init_5 = false;
        uint _e20 = k_14;
        if ((_e20 < 4u)) {
        } else {
            break;
        }
        {
            uint _e25 = k_14;
            float4 w_8 = sim.waves[_e25];
            float _e38 = sim.time;
            uint _e41 = k_14;
            float _e43 = wph[min(uint(_e41), 3u)];
            float ph_2 = ((((w_8.x * p_14.x) + (w_8.y * p_14.y)) + (w_8.z * _e38)) + _e43);
            float2 _e45 = v_6;
            v_6 = (_e45 + (float2(w_8.y, -(w_8.x)) * ((cos(ph_2) * w_8.w) / max(length(w_8.xy), 0.0001))));
        }
    }
    float2 _e63 = v_6;
    float _e67 = sim.weather.x;
    const float2 _e69 = dropFlow(p_14);
    const float2 _e75 = wakeFlow(p_14);
    return (((_e63 * _e67) + (IDLE_RAIN ? (0.0).xx : _e69)) + _e75);
}

float2 swayK(float2 k_15)
{
    float2 _e3 = sim.world;
    float2 q_2 = ((6.2831855).xx / _e3);
    return (round((k_15 / q_2)) * q_2);
}

float edgeSway(float2 p_15, float2 n_1, float2 flow)
{
    float t_7 = sim.time;
    float push = clamp((dot(flow, n_1) * 0.5), -0.9, 0.9);
    float4 ph_3 = sim.edgePh;
    const float2 _e18 = swayK(float2(0.747, 0.504));
    const float2 _e29 = swayK(float2(-0.252, 0.54600006));
    const float2 _e41 = swayK(float2(0.60899997, -2.0159998));
    float wob = ((sin((dot(p_15, _e18) + ((t_7 * 0.7) + ph_3.x))) * sin((dot(p_15, _e29) - ((t_7 * 0.45) + ph_3.y)))) + (0.5 * sin((dot(p_15, _e41) + ((t_7 * 1.3) + ph_3.z)))));
    return (push + (0.12 * wob));
}

bool iceOn()
{
    bool local_173 = (bool)0;

    if (HEAT_ON) {
        float _e5 = asfloat(thermal.Load(8388608));
        local_173 = (asuint(_e5) != 0u);
    } else {
        local_173 = false;
    }
    bool _e10 = local_173;
    return _e10;
}

bool pondOn()
{
    bool local_174 = (bool)0;
    bool local_175 = (bool)0;
    bool local_176 = (bool)0;

    if (true) {
        local_174 = POND;
    } else {
        local_174 = false;
    }
    bool _e7 = local_174;
    if (_e7) {
        float _e13 = sim.pond.x;
        local_175 = (_e13 < 1.0);
    } else {
        local_175 = false;
    }
    bool _e17 = local_175;
    if (!(_e17)) {
        const bool _e21 = iceOn();
        local_176 = _e21;
    } else {
        local_176 = true;
    }
    bool _e23 = local_176;
    return _e23;
}

float2 flowWith(float2 open, float3 pd)
{
    float2 v_7 = (float2)0;

    v_7 = open;
    const bool _e3 = pondOn();
    if (_e3) {
        float gl = length(pd.yz);
        float dist = (pd.x / max(gl, 0.0001));
        float2 n_5 = (pd.yz / (max(gl, 0.0001)).xx);
        float calm = smoothstep(0.0, 1.0, dist);
        float2 _e18 = v_7;
        float2 _e19 = v_7;
        v_7 = (_e18 - (n_5 * (max(dot(_e19, n_5), 0.0) * (1.0 - calm))));
        float2 _e28 = v_7;
        v_7 = (_e28 * ((dist > 0.0) ? lerp(0.3, 1.0, calm) : 0.0));
    }
    float2 _e37 = v_7;
    return _e37;
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

uint wrapCell(int x_5, int y_1)
{
    uint _e5 = sim.grid.x;
    int gw_1 = int(_e5);
    uint _e10 = sim.grid.y;
    int gh = int(_e10);
    uint _e19 = sim.grid.x;
    return ((uint(naga_mod(asint(asuint(naga_mod(y_1, gh)) + asuint(gh)), gh)) * _e19) + uint(naga_mod(asint(asuint(naga_mod(x_5, gw_1)) + asuint(gw_1)), gw_1)));
}

float blockCell(uint block, int x_6, int y_2)
{
    const uint _e6 = wrapCell(x_6, y_2);
    float _e9 = asfloat(thermal.Load(((block * MAX_CELLS) + _e6)*4));
    return _e9;
}

float3 smoothField(uint block_1, int2 i_6, float2 t_2)
{
    float v_8[16] = (float[16])0;
    int y_3 = int(0);
    int x_7 = (int)0;

    uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
    bool loop_init_6 = true;
    while(true) {
        if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
        loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
        if (!loop_init_6) {
            int _e35 = y_3;
            y_3 = asint(asuint(_e35) + asuint(int(1)));
        }
        loop_init_6 = false;
        int _e6 = y_3;
        if ((_e6 < int(4))) {
        } else {
            break;
        }
        {
            x_7 = int(0);
            uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
            bool loop_init_7 = true;
            while(true) {
                if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
                loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
                if (!loop_init_7) {
                    int _e32 = x_7;
                    x_7 = asint(asuint(_e32) + asuint(int(1)));
                }
                loop_init_7 = false;
                int _e11 = x_7;
                if ((_e11 < int(4))) {
                } else {
                    break;
                }
                {
                    int _e14 = y_3;
                    int _e17 = x_7;
                    int _e23 = x_7;
                    int _e28 = y_3;
                    const float _e30 = blockCell(block_1, asint(asuint(asint(asuint(i_6.x) - asuint(int(1)))) + asuint(_e23)), asint(asuint(asint(asuint(i_6.y) - asuint(int(1)))) + asuint(_e28)));
                    v_8[min(uint(asint(asuint(asint(asuint(_e14) * asuint(int(4)))) + asuint(_e17))), 15u)] = _e30;
                }
            }
        }
    }
    float _e38 = v_8[5];
    float _e40 = v_8[6];
    float _e44 = v_8[9];
    float _e46 = v_8[10];
    float val = lerp(lerp(_e38, _e40, t_2.x), lerp(_e44, _e46, t_2.x), t_2.y);
    float _e52 = v_8[6];
    float _e54 = v_8[4];
    float _e57 = v_8[7];
    float _e59 = v_8[5];
    float _e64 = v_8[10];
    float _e66 = v_8[8];
    float _e69 = v_8[11];
    float _e71 = v_8[9];
    float gx = (lerp(lerp((_e52 - _e54), (_e57 - _e59), t_2.x), lerp((_e64 - _e66), (_e69 - _e71), t_2.x), t_2.y) * 0.5);
    float _e80 = v_8[9];
    float _e82 = v_8[1];
    float _e85 = v_8[10];
    float _e87 = v_8[2];
    float _e92 = v_8[13];
    float _e94 = v_8[5];
    float _e97 = v_8[14];
    float _e99 = v_8[6];
    float gy = (lerp(lerp((_e80 - _e82), (_e85 - _e87), t_2.x), lerp((_e92 - _e94), (_e97 - _e99), t_2.x), t_2.y) * 0.5);
    return float3(val, gx, gy);
}

float shoreDist(float3 pd_1)
{
    return (pd_1.x / max(length(pd_1.yz), 0.0001));
}

float3 pondWith(float2 p_16, float2 open_1)
{
    float3 e_1 = float3(1.0, 0.0, 0.0);
    bool local_177 = (bool)0;

    const bool _e7 = pondOn();
    if (!(_e7)) {
        float3 _e9 = e_1;
        return _e9;
    }
    float2 u_3 = (p_16 - (0.5).xx);
    int2 i_14 = naga_f2i32(floor(u_3));
    float2 t_8 = (u_3 - floor(u_3));
    if (true) {
        float _e25 = sim.pond.x;
        local_177 = (_e25 < 1.0);
    } else {
        local_177 = false;
    }
    bool _e29 = local_177;
    if (_e29) {
        const float3 _e31 = smoothField(1u, i_14, t_8);
        float _e35 = sim.pond.x;
        e_1 = float3((_e35 - _e31.x), _e31.yz);
        float gl_1 = length(_e31.yz);
        if ((gl_1 > 1e-5)) {
            float _e45 = e_1.x;
            const float _e49 = edgeSway(p_16, (_e31.yz / (gl_1).xx), open_1);
            e_1.x = (_e45 + (_e49 * gl_1));
        }
    }
    const bool _e52 = iceOn();
    if (_e52) {
        const float3 _e54 = smoothField(3u, i_14, t_8);
        float3 ice = float3((0.5 - _e54.x), _e54.yz);
        const float _e60 = shoreDist(ice);
        float3 _e61 = e_1;
        const float _e62 = shoreDist(_e61);
        if ((_e60 < _e62)) {
            e_1 = ice;
        }
    }
    float3 _e64 = e_1;
    return _e64;
}

bool inIce(float2 p_17)
{
    const bool _e1 = iceOn();
    if (!(_e1)) {
        return false;
    }
    float2 u_4 = (p_17 - (0.5).xx);
    int2 i_15 = naga_f2i32(floor(u_4));
    float2 t_9 = (u_4 - floor(u_4));
    const float _e14 = blockCell(3u, i_15.x, i_15.y);
    const float _e20 = blockCell(3u, asint(asuint(i_15.x) + asuint(int(1))), i_15.y);
    const float _e28 = blockCell(3u, i_15.x, asint(asuint(i_15.y) + asuint(int(1))));
    const float _e36 = blockCell(3u, asint(asuint(i_15.x) + asuint(int(1))), asint(asuint(i_15.y) + asuint(int(1))));
    return (lerp(lerp(_e14, _e20, t_9.x), lerp(_e28, _e36, t_9.x), t_9.y) > 0.97);
}

float lightAt(float2 p_18)
{
    float _e3 = sim.ambient;
    float _e6 = sim.ambient;
    float2 _e11 = sim.world;
    float _e14 = sim.time;
    float4 _e17[4] = sim.tide;
    float4 _e20 = sim.tidePh;
    const float _e21 = tideAt(p_18, _e11, _e14, _e17, _e20);
    float _e25 = sim.season;
    float _e31 = sim.pond.z;
    float4 _e35 = sim.duck;
    float4 _e38 = sim.duckB;
    float2 _e41 = sim.world;
    const float _e42 = duckShade(p_18, _e35, _e38, _e41);
    const float _e49 = lampLight(p_18, (((_e3 + (((1.0 - _e6) * _e21) * _e25)) * _e31) * (1.0 - (IDLE_DUCK ? 0.0 : _e42))));
    return _e49;
}

float2 lightSlope(float2 p_19)
{
    float2 gs = (0.0).xx;
    float gm = 0.0;
    uint k_16 = 0u;
    float2 dir_1 = (float2)0;
    bool local_178 = (bool)0;
    bool local_179 = (bool)0;

    float2 _e3 = sim.world;
    float2 u_5 = ((p_19 / _e3) * 6.2831855);
    uint2 loop_bound_10 = uint2(4294967295u, 4294967295u);
    bool loop_init_8 = true;
    while(true) {
        if (all(loop_bound_10 == uint2(0u, 0u))) { break; }
        loop_bound_10 -= uint2(loop_bound_10.y == 0u, 1u);
        if (!loop_init_8) {
            uint _e63 = k_16;
            k_16 = (_e63 + 1u);
        }
        loop_init_8 = false;
        uint _e14 = k_16;
        if ((_e14 < 4u)) {
        } else {
            break;
        }
        {
            uint _e19 = k_16;
            float4 w_9 = sim.tide[_e19];
            float2 _e22 = gs;
            float _e34 = sim.time;
            uint _e39 = k_16;
            float _e41 = sim.tidePh[_e39];
            float2 _e49 = sim.world;
            gs = (_e22 + (((w_9.w * cos(((((w_9.x * u_5.x) + (w_9.y * u_5.y)) + (w_9.z * _e34)) + _e41))) * w_9.xy) / _e49));
            float _e52 = gm;
            float2 _e57 = sim.world;
            gm = (_e52 + (w_9.w * length((w_9.xy / _e57))));
        }
    }
    float2 _e65 = gs;
    float2 _e66 = gs;
    float _e68 = gm;
    dir_1 = (_e65 / (max(length(_e66), max((_e68 * 0.3), 1e-9))).xx);
    if (true) {
        float _e85 = sim.duck.w;
        local_178 = (_e85 > 0.0);
    } else {
        local_178 = false;
    }
    bool _e89 = local_178;
    if (_e89) {
        float2 e_7 = float2(0.5, 0.0);
        float4 _e95 = sim.duck;
        float4 _e98 = sim.duckB;
        float2 _e101 = sim.world;
        const float _e102 = duckShade(p_19, _e95, _e98, _e101);
        float4 _e107 = sim.duck;
        float4 _e110 = sim.duckB;
        float2 _e113 = sim.world;
        const float _e114 = duckShade((p_19 + float2(0.5, 0.0)), _e107, _e110, _e113);
        float4 _e119 = sim.duck;
        float4 _e122 = sim.duckB;
        float2 _e125 = sim.world;
        const float _e126 = duckShade((p_19 - float2(0.5, 0.0)), _e119, _e122, _e125);
        float4 _e132 = sim.duck;
        float4 _e135 = sim.duckB;
        float2 _e138 = sim.world;
        const float _e139 = duckShade((p_19 + float2(0.0, 0.5)), _e132, _e135, _e138);
        float4 _e144 = sim.duck;
        float4 _e147 = sim.duckB;
        float2 _e150 = sim.world;
        const float _e151 = duckShade((p_19 - float2(0.0, 0.5)), _e144, _e147, _e150);
        float2 ds = float2((_e114 - _e126), (_e139 - _e151));
        float2 _e154 = dir_1;
        dir_1 = ((_e154 * (1.0 - _e102)) - (ds * 4.0));
    }
    float4 lp_1 = sim.hand.lamp;
    if (true) {
        local_179 = (lp_1.w != 0.0);
    } else {
        local_179 = false;
    }
    bool _e174 = local_179;
    if (_e174) {
        float2 _e175 = dir_1;
        const float2 _e177 = handD(p_19, lp_1.xy);
        const float2 _e179 = discSlope(_e177, lp_1.z);
        dir_1 = (_e175 + (_e179 * ((0.5 * lp_1.z) * lp_1.w)));
    }
    float2 _e187 = dir_1;
    float2 _e188 = dir_1;
    return (_e187 / (max(length(_e188), 1.0)).xx);
}

float2 wrapPos(float2 p_20)
{
    float2 _e3 = sim.world;
    float2 _e6 = sim.world;
    return (p_20 - (_e3 * floor((p_20 / _e6))));
}

float heatCell(int x_8, int y_4)
{
    uint _e5 = sim.grid.x;
    int gw_2 = int(_e5);
    uint _e10 = sim.grid.y;
    int gh_1 = int(_e10);
    uint _e20 = sim.grid.x;
    float _e28 = asfloat(thermal.Load(((uint(naga_mod(asint(asuint(naga_mod(y_4, gh_1)) + asuint(gh_1)), gh_1)) * _e20) + uint(naga_mod(asint(asuint(naga_mod(x_8, gw_2)) + asuint(gw_2)), gw_2)))*4));
    return _e28;
}

float3 heatSample(float2 p_21)
{
    if (false) {
        return float3(16.0, 0.0, 0.0);
    }
    float2 u_6 = (p_21 - (0.5).xx);
    int2 i_16 = naga_f2i32(floor(u_6));
    float2 t_10 = (u_6 - floor(u_6));
    const float _e15 = heatCell(i_16.x, i_16.y);
    const float _e20 = heatCell(asint(asuint(i_16.x) + asuint(int(1))), i_16.y);
    const float _e25 = heatCell(i_16.x, asint(asuint(i_16.y) + asuint(int(1))));
    const float _e32 = heatCell(asint(asuint(i_16.x) + asuint(int(1))), asint(asuint(i_16.y) + asuint(int(1))));
    return float3(lerp(lerp(_e15, _e20, t_10.x), lerp(_e25, _e32, t_10.x), t_10.y), lerp((_e20 - _e15), (_e32 - _e25), t_10.y), lerp((_e25 - _e15), (_e32 - _e20), t_10.x));
}

Thermal cellThermal(Genome g_8, float t_3)
{
    if (false) {
        const Thermal thermal_2 = ConstructThermal(1.0, 0.0, 0.0, false);
        return thermal_2;
    }
    const Thermal _e12 = thermalState(g_8, t_3, 0.25, 1.25, 0.5, 0.6);
    const Thermal thermal_3 = _e12;
    return thermal_3;
}

void depositHeat(float2 p_22, float e_2)
{
    bool local_180 = (bool)0;

    if (HEAT_ON) {
        local_180 = (e_2 > 0.0);
    } else {
        local_180 = false;
    }
    bool _e8 = local_180;
    if (_e8) {
        const uint _e10 = heatAccAt();
        const uint _e11 = cellOf(p_22);
        uint _e19; ledger.InterlockedAdd((_e10 + _e11)*4, naga_f2u32(((e_2 * 1048576.0) + 0.5)), _e19);
        return;
    } else {
        return;
    }
}

float spec(float d_7)
{
    float c_6 = min(max(d_7, 0.0), 1.0);
    return pow(c_6, 2.0);
}

float take(float raw, float skill, float fit)
{
    return (raw * min(0.8, ((skill * fit) * 1.5)));
}

uint dietGuild(Genome g_9)
{
    if ((g_9.photo > 0.55)) {
        return 0u;
    }
    float m_4 = max(g_9.dFlesh, max(g_9.dHusk, g_9.dGlint));
    if ((g_9.dFlesh >= m_4)) {
        return 2u;
    }
    if ((g_9.dHusk >= m_4)) {
        return 3u;
    }
    return 1u;
}

uint ledgerGuild(Genome g_10)
{
    const uint _e1 = dietGuild(g_10);
    if (true) {
        return _e1;
    }
    if ((_e1 != 0u)) {
        return 3u;
    }
    if ((g_10.adhesion <= 0.15)) {
        return 2u;
    }
    const Grow _e12 = growOf(g_10);
    return (_e12.tree ? 1u : 0u);
}

bool claimed(uint a_2, uint v_9)
{
    _atomic_compare_exchange_result_Uint_4_ _e5; ledger.InterlockedCompareExchange(a_2*4, 0u, v_9, _e5.old_value);
    _e5.exchanged = (_e5.old_value == 0u);
    return _e5.exchanged;
}

void addEnergy(uint guild, uint slot_1, float e_3)
{
    if ((e_3 > 0.0)) {
        uint _e17; ledger.InterlockedAdd(((META_ENERGY + (8u * guild)) + slot_1)*4, naga_f2u32(((e_3 * 1000.0) + 0.5)), _e17);
        return;
    } else {
        return;
    }
}

float deriveMetab(Genome g_11)
{
    bool local_181 = (bool)0;
    bool local_182 = (bool)0;

    const bool _e50 = sheathOf(g_11);
    const bool _e55 = pierceOf(g_11);
    if (!((g_11.dev.x >= 2147483648u))) {
        local_181 = (g_11.tail.x > 0.0);
    } else {
        local_181 = true;
    }
    bool _e79 = local_181;
    if (_e79) {
        local_182 = (g_11.adhesion > 0.15);
    } else {
        local_182 = false;
    }
    bool _e86 = local_182;
    return ((((((((((((((0.012 + (0.0032 * g_11.force)) + (0.012 * g_11.radius)) + (0.00012 * g_11.lifespan)) + (0.003 * (1.0 - g_11.advect))) + (0.004 * g_11.size)) + ((0.018 * g_11.swim) * (1.0 - g_11.photo))) + (0.006 * g_11.align)) + (0.004 * g_11.adhesion)) + (0.012 * g_11.calcify)) + (0.012 * abs(g_11.tail.z))) + (_e50 ? 0.008 : 0.0)) + (_e55 ? 0.008 : 0.0)) + (((0.0 * g_11.beat.x) * g_11.beat.y) * float(_e86))) * 0.75);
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

void finalize(uint slot_2)
{
    float _e4 = asfloat(genomes.Load(96+slot_2*224));
    float _e6 = asfloat(genomes.Load(100+slot_2*224));
    float _e9 = asfloat(genomes.Load(104+slot_2*224));
    float s_18 = max(((_e4 + _e6) + _e9), 0.001);
    float _e15 = asfloat(genomes.Load(96+slot_2*224));
    genomes.Store(96+slot_2*224, asuint((_e15 / s_18)));
    float _e19 = asfloat(genomes.Load(100+slot_2*224));
    genomes.Store(100+slot_2*224, asuint((_e19 / s_18)));
    float _e23 = asfloat(genomes.Load(104+slot_2*224));
    genomes.Store(104+slot_2*224, asuint((_e23 / s_18)));
    Genome _e26 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(slot_2*224+0+0)), asuint(genomes.Load4(slot_2*224+0+16)), asuint(genomes.Load4(slot_2*224+0+32))), asuint(genomes.Load4(slot_2*224+48)), asfloat(genomes.Load(slot_2*224+64)), asfloat(genomes.Load(slot_2*224+68)), asfloat(genomes.Load(slot_2*224+72)), asfloat(genomes.Load(slot_2*224+76)), asfloat(genomes.Load(slot_2*224+80)), asfloat(genomes.Load(slot_2*224+84)), asfloat(genomes.Load(slot_2*224+88)), asfloat(genomes.Load(slot_2*224+92)), asfloat(genomes.Load(slot_2*224+96)), asfloat(genomes.Load(slot_2*224+100)), asfloat(genomes.Load(slot_2*224+104)), asfloat(genomes.Load(slot_2*224+108)), asfloat(genomes.Load(slot_2*224+112)), asfloat(genomes.Load(slot_2*224+116)), asfloat(genomes.Load(slot_2*224+120)), asfloat(genomes.Load(slot_2*224+124)), asfloat(genomes.Load(slot_2*224+128)), asfloat(genomes.Load(slot_2*224+132)), asfloat(genomes.Load(slot_2*224+136)), asfloat(genomes.Load(slot_2*224+140)), asfloat(genomes.Load(slot_2*224+144)), asfloat(genomes.Load(slot_2*224+148)), asfloat(genomes.Load(slot_2*224+152)), asuint(genomes.Load(slot_2*224+156)), asuint(genomes.Load(slot_2*224+160)), asuint(genomes.Load(slot_2*224+164)), asfloat(genomes.Load(slot_2*224+168)), asuint(genomes.Load(slot_2*224+172)), asfloat(genomes.Load(slot_2*224+176)), asfloat(genomes.Load(slot_2*224+180)), asfloat(genomes.Load(slot_2*224+184)), asfloat(genomes.Load(slot_2*224+188)), asfloat(genomes.Load4(slot_2*224+192)), asfloat(genomes.Load4(slot_2*224+208)));
    const float _e27 = deriveMetab(_e26);
    genomes.Store(80+slot_2*224, asuint(_e27));
    Genome _e29 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(slot_2*224+0+0)), asuint(genomes.Load4(slot_2*224+0+16)), asuint(genomes.Load4(slot_2*224+0+32))), asuint(genomes.Load4(slot_2*224+48)), asfloat(genomes.Load(slot_2*224+64)), asfloat(genomes.Load(slot_2*224+68)), asfloat(genomes.Load(slot_2*224+72)), asfloat(genomes.Load(slot_2*224+76)), asfloat(genomes.Load(slot_2*224+80)), asfloat(genomes.Load(slot_2*224+84)), asfloat(genomes.Load(slot_2*224+88)), asfloat(genomes.Load(slot_2*224+92)), asfloat(genomes.Load(slot_2*224+96)), asfloat(genomes.Load(slot_2*224+100)), asfloat(genomes.Load(slot_2*224+104)), asfloat(genomes.Load(slot_2*224+108)), asfloat(genomes.Load(slot_2*224+112)), asfloat(genomes.Load(slot_2*224+116)), asfloat(genomes.Load(slot_2*224+120)), asfloat(genomes.Load(slot_2*224+124)), asfloat(genomes.Load(slot_2*224+128)), asfloat(genomes.Load(slot_2*224+132)), asfloat(genomes.Load(slot_2*224+136)), asfloat(genomes.Load(slot_2*224+140)), asfloat(genomes.Load(slot_2*224+144)), asfloat(genomes.Load(slot_2*224+148)), asfloat(genomes.Load(slot_2*224+152)), asuint(genomes.Load(slot_2*224+156)), asuint(genomes.Load(slot_2*224+160)), asuint(genomes.Load(slot_2*224+164)), asfloat(genomes.Load(slot_2*224+168)), asuint(genomes.Load(slot_2*224+172)), asfloat(genomes.Load(slot_2*224+176)), asfloat(genomes.Load(slot_2*224+180)), asfloat(genomes.Load(slot_2*224+184)), asfloat(genomes.Load(slot_2*224+188)), asfloat(genomes.Load4(slot_2*224+192)), asfloat(genomes.Load4(slot_2*224+208)));
    const float3 _e31 = roleColor(_e29, 0u);
    float4 _e33 = float4(_e31, 1.0);
    genomes.Store(156+slot_2*224, asuint((uint(round(clamp(_e33[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e33[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e33[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e33[3], 0.0, 1.0) * 255.0)) << 24)));
    return;
}

bool claimSlot(uint k_17)
{
    uint c_3 = 0u;

    const bool _e4 = claimed((META_SLOT + k_17), 1u);
    if (!(_e4)) {
        return false;
    }
    const uint _e7 = splBase();
    uint o_5 = ((_e7 + SPL_CAUSE) + (k_17 * SPL_NC));
    uint2 loop_bound_11 = uint2(4294967295u, 4294967295u);
    bool loop_init_9 = true;
    while(true) {
        if (all(loop_bound_11 == uint2(0u, 0u))) { break; }
        loop_bound_11 -= uint2(loop_bound_11.y == 0u, 1u);
        if (!loop_init_9) {
            uint _e24 = c_3;
            c_3 = (_e24 + 1u);
        }
        loop_init_9 = false;
        uint _e15 = c_3;
        if ((_e15 < SPL_NC)) {
        } else {
            break;
        }
        {
            uint _e19 = c_3;
            { uint dummy_8 = 0; ledger.InterlockedExchange((o_5 + _e19)*4, 0u, dummy_8); }
        }
    }
    return true;
}

uint allocSlot(inout uint s_8)
{
    uint t_4 = 0u;

    uint2 loop_bound_12 = uint2(4294967295u, 4294967295u);
    bool loop_init_10 = true;
    while(true) {
        if (all(loop_bound_12 == uint2(0u, 0u))) { break; }
        loop_bound_12 -= uint2(loop_bound_12.y == 0u, 1u);
        if (!loop_init_10) {
            uint _e15 = t_4;
            t_4 = (_e15 + 1u);
        }
        loop_init_10 = false;
        uint _e3 = t_4;
        if ((_e3 < 12u)) {
        } else {
            break;
        }
        {
            uint _e6 = s_8;
            const uint _e7 = pcg(_e6);
            s_8 = _e7;
            uint _e9 = s_8;
            uint k_29 = (FIRST_LIFE + naga_mod(_e9, 1019u));
            const bool _e13 = claimSlot(k_29);
            if (_e13) {
                return k_29;
            }
        }
    }
    return NONE;
}

uint mutSig(uint v_10, float m, inout uint s_9)
{
    const float4 _e4 = g4_(s_9);
    float4 _e11 = clamp(((float4(int4(v_10 << 24, v_10 << 16, v_10 << 8, v_10) >> 24) / 127.0) + (_e4 * m)), (-1.0).xxxx, (1.0).xxxx);
    return uint((int(round(clamp(_e11[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e11[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e11[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e11[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24));
}

uint sampleRole(Genome g_12, uint r_4, inout uint s_10)
{
    uint _e4 = g_12.dev[min(uint(r_4), 3u)];
    float3 row = (float4(_e4 & 0xFF, _e4 >> 8 & 0xFF, _e4 >> 16 & 0xFF, _e4 >> 24) / 255.0).xyz;
    const float _e7 = rnd(s_10);
    float u_7 = (_e7 * max(((row.x + row.y) + row.z), 0.001));
    if ((u_7 < row.x)) {
        return 0u;
    }
    if ((u_7 < (row.x + row.y))) {
        return 1u;
    }
    return 2u;
}

void mutateInto(uint slot_3, uint parentKind, inout uint s_11)
{
    uint r_5 = 0u;
    uint r_6 = 0u;
    float thermo = (float)0;
    float4 gw = (float4)0;

    const float _e7 = rnd(s_11);
    float m_5 = (0.04 + (0.8 * pow(_e7, 3.0)));
    uint2 loop_bound_13 = uint2(4294967295u, 4294967295u);
    bool loop_init_11 = true;
    while(true) {
        if (all(loop_bound_13 == uint2(0u, 0u))) { break; }
        loop_bound_13 -= uint2(loop_bound_13.y == 0u, 1u);
        if (!loop_init_11) {
            uint _e48 = r_5;
            r_5 = (_e48 + 1u);
        }
        loop_init_11 = false;
        uint _e16 = r_5;
        if ((_e16 < 3u)) {
        } else {
            break;
        }
        {
            uint _e20 = r_5;
            uint _e23 = r_5;
            uint _e26 = asuint(genomes.Load(0+_e23*16+0+parentKind*224));
            const uint _e27 = mutSig(_e26, m_5, s_11);
            uint _e29 = r_5;
            uint _e32 = asuint(genomes.Load(4+_e29*16+0+parentKind*224));
            const uint _e33 = mutSig(_e32, m_5, s_11);
            uint _e35 = r_5;
            uint _e38 = asuint(genomes.Load(8+_e35*16+0+parentKind*224));
            const uint _e39 = mutSig(_e38, m_5, s_11);
            uint _e41 = r_5;
            uint _e44 = asuint(genomes.Load(12+_e41*16+0+parentKind*224));
            const uint _e45 = mutSig(_e44, m_5, s_11);
            genomes.Store4(_e20*16+0+slot_3*224, asuint(uint4(_e27, _e33, _e39, _e45)));
        }
    }
    const float _e50 = rnd(s_11);
    if ((_e50 < 0.06)) {
        const float _e53 = rnd(s_11);
        uint r_10 = min(naga_f2u32((_e53 * 3.0)), 2u);
        const float4 _e61 = r4_(s_11);
        const float4 _e63 = r4_(s_11);
        const float4 _e65 = r4_(s_11);
        const float4 _e67 = r4_(s_11);
        genomes.Store4(r_10*16+0+slot_3*224, asuint(uint4(uint((int(round(clamp(_e61[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e61[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e61[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e61[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24)), uint((int(round(clamp(_e63[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e63[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e63[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e63[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24)), uint((int(round(clamp(_e65[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e65[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e65[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e65[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24)), uint((int(round(clamp(_e67[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e67[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e67[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e67[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24)))));
    } else {
        const float _e70 = rnd(s_11);
        if ((_e70 < 0.05)) {
            const float _e73 = rnd(s_11);
            uint a_6 = min(naga_f2u32((_e73 * 3.0)), 2u);
            const float _e81 = rnd(s_11);
            uint b_7 = naga_mod(((a_6 + 1u) + min(naga_f2u32((_e81 * 2.0)), 1u)), 3u);
            uint4 _e94 = asuint(genomes.Load4(a_6*16+0+slot_3*224));
            genomes.Store4(b_7*16+0+slot_3*224, asuint(_e94));
        }
    }
    uint2 loop_bound_14 = uint2(4294967295u, 4294967295u);
    bool loop_init_12 = true;
    while(true) {
        if (all(loop_bound_14 == uint2(0u, 0u))) { break; }
        loop_bound_14 -= uint2(loop_bound_14.y == 0u, 1u);
        if (!loop_init_12) {
            uint _e120 = r_6;
            r_6 = (_e120 + 1u);
        }
        loop_init_12 = false;
        uint _e97 = r_6;
        if ((_e97 < 3u)) {
        } else {
            break;
        }
        {
            uint _e101 = r_6;
            uint _e104 = r_6;
            uint _e106 = asuint(genomes.Load(_e104*4+48+parentKind*224));
            const float4 _e108 = g4_(s_11);
            float4 _e117 = clamp(((float4(_e106 & 0xFF, _e106 >> 8 & 0xFF, _e106 >> 16 & 0xFF, _e106 >> 24) / 255.0) + ((_e108 * m_5) * 0.35)), (0.0).xxxx, (1.0).xxxx);
            genomes.Store(_e101*4+48+slot_3*224, asuint((uint(round(clamp(_e117[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e117[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e117[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e117[3], 0.0, 1.0) * 255.0)) << 24)));
        }
    }
    float _e124 = asfloat(genomes.Load(64+parentKind*224));
    const float _e125 = gauss(s_11);
    genomes.Store(64+slot_3*224, asuint(clamp((_e124 + ((_e125 * m_5) * 0.12)), 0.4, 1.0)));
    float _e135 = asfloat(genomes.Load(68+parentKind*224));
    const float _e136 = gauss(s_11);
    genomes.Store(68+slot_3*224, asuint(clamp((_e135 + ((_e136 * m_5) * 0.06)), 0.12, 0.5)));
    float _e146 = asfloat(genomes.Load(72+parentKind*224));
    const float _e147 = gauss(s_11);
    genomes.Store(72+slot_3*224, asuint(clamp((_e146 * exp(((_e147 * m_5) * 0.4))), 1.0, 16.0)));
    float _e158 = asfloat(genomes.Load(76+parentKind*224));
    const float _e159 = gauss(s_11);
    genomes.Store(76+slot_3*224, asuint(clamp((_e158 * exp(((_e159 * m_5) * 0.4))), 0.015, 0.4)));
    float _e170 = asfloat(genomes.Load(84+parentKind*224));
    const float _e171 = gauss(s_11);
    genomes.Store(84+slot_3*224, asuint(clamp((_e170 * exp(((_e171 * m_5) * 0.4))), 20.0, 500.0)));
    float _e182 = asfloat(genomes.Load(88+parentKind*224));
    const float _e183 = gauss(s_11);
    genomes.Store(88+slot_3*224, asuint(clamp((_e182 * exp(((_e183 * m_5) * 0.3))), 0.6, 4.0)));
    float _e194 = asfloat(genomes.Load(92+parentKind*224));
    const float _e195 = gauss(s_11);
    genomes.Store(92+slot_3*224, asuint(clamp((_e194 + ((_e195 * m_5) * 0.08)), 0.2, 0.7)));
    float _e205 = asfloat(genomes.Load(96+parentKind*224));
    const float _e206 = gauss(s_11);
    genomes.Store(96+slot_3*224, asuint(max((_e205 + ((_e206 * m_5) * 0.3)), 0.0)));
    float _e215 = asfloat(genomes.Load(100+parentKind*224));
    const float _e216 = gauss(s_11);
    genomes.Store(100+slot_3*224, asuint(max((_e215 + ((_e216 * m_5) * 0.3)), 0.0)));
    float _e225 = asfloat(genomes.Load(104+parentKind*224));
    const float _e226 = gauss(s_11);
    genomes.Store(104+slot_3*224, asuint(max((_e225 + ((_e226 * m_5) * 0.3)), 0.0)));
    float _e235 = asfloat(genomes.Load(108+parentKind*224));
    const float _e236 = gauss(s_11);
    genomes.Store(108+slot_3*224, asuint(clamp((_e235 * exp(((_e236 * m_5) * 0.5))), 0.002, 0.08)));
    float _e247 = asfloat(genomes.Load(112+parentKind*224));
    const float _e248 = gauss(s_11);
    genomes.Store(112+slot_3*224, asuint(frac(((_e247 + ((_e248 * m_5) * 0.35)) + 1.0))));
    float _e258 = asfloat(genomes.Load(116+parentKind*224));
    const float _e259 = gauss(s_11);
    genomes.Store(116+slot_3*224, asuint(clamp((_e258 + ((_e259 * m_5) * 0.1)), 0.4, 1.0)));
    float _e269 = asfloat(genomes.Load(120+parentKind*224));
    const float _e270 = gauss(s_11);
    genomes.Store(120+slot_3*224, asuint(clamp((_e269 + ((_e270 * m_5) * 0.08)), 0.45, 0.8)));
    float _e280 = asfloat(genomes.Load(124+parentKind*224));
    const float _e281 = gauss(s_11);
    genomes.Store(124+slot_3*224, asuint(clamp((_e280 * exp(((_e281 * m_5) * 0.35))), 0.45, 2.6)));
    float _e292 = asfloat(genomes.Load(128+parentKind*224));
    genomes.Store(128+slot_3*224, asuint(_e292));
    const float _e293 = rnd(s_11);
    if ((_e293 < (m_5 * 0.6))) {
        const float _e298 = rnd(s_11);
        genomes.Store(128+slot_3*224, asuint(floor((_e298 * 12.0))));
    }
    float _e304 = asfloat(genomes.Load(132+parentKind*224));
    const float _e305 = gauss(s_11);
    genomes.Store(132+slot_3*224, asuint(clamp((_e304 + ((_e305 * m_5) * 0.2)), 0.0, 1.0)));
    float _e315 = asfloat(genomes.Load(136+parentKind*224));
    const float _e316 = gauss(s_11);
    genomes.Store(136+slot_3*224, asuint(clamp((_e315 + ((_e316 * m_5) * 0.1)), -0.35, 0.35)));
    float _e326 = asfloat(genomes.Load(140+parentKind*224));
    const float _e327 = gauss(s_11);
    genomes.Store(140+slot_3*224, asuint(clamp((_e326 + ((_e327 * m_5) * 0.15)), 0.03, 1.0)));
    float _e337 = asfloat(genomes.Load(144+parentKind*224));
    const float _e338 = gauss(s_11);
    genomes.Store(144+slot_3*224, asuint(clamp((_e337 + ((_e338 * m_5) * 0.5)), 0.0, 3.0)));
    float _e348 = asfloat(genomes.Load(148+parentKind*224));
    const float _e349 = gauss(s_11);
    genomes.Store(148+slot_3*224, asuint(clamp((_e348 + ((_e349 * m_5) * 0.3)), 0.0, 1.0)));
    float _e359 = asfloat(genomes.Load(152+parentKind*224));
    const float _e360 = gauss(s_11);
    genomes.Store(152+slot_3*224, asuint(clamp((_e359 + ((_e360 * m_5) * 0.25)), 0.0, 1.0)));
    float _e370 = asfloat(genomes.Load(176+parentKind*224));
    const float _e371 = gauss(s_11);
    genomes.Store(176+slot_3*224, asuint(clamp((_e370 + ((_e371 * m_5) * 0.25)), 0.0, 1.0)));
    float _e381 = asfloat(genomes.Load(180+parentKind*224));
    const float _e382 = gauss(s_11);
    genomes.Store(180+slot_3*224, asuint(clamp((_e381 + ((_e382 * m_5) * 0.2)), 0.0, 1.0)));
    const float _e390 = rnd(s_11);
    if ((_e390 < (m_5 * 0.1))) {
        const float _e395 = rnd(s_11);
        float _e400 = asfloat(genomes.Load(180+slot_3*224));
        genomes.Store(180+slot_3*224, asuint(((_e400 < 0.05) ? lerp(0.2, 0.8, _e395) : 0.0)));
    }
    const float _e405 = rnd(s_11);
    if ((_e405 < (m_5 * 0.15))) {
        const float _e410 = rnd(s_11);
        float _e415 = asfloat(genomes.Load(176+slot_3*224));
        genomes.Store(176+slot_3*224, asuint(((_e415 < 0.15) ? lerp(0.3, 1.0, _e410) : 0.0)));
    }
    float _e422 = asfloat(genomes.Load(184+parentKind*224));
    const float _e423 = gauss(s_11);
    genomes.Store(184+slot_3*224, asuint(clamp((_e422 + ((_e423 * m_5) * 3.0)), 0.0, 45.0)));
    float _e433 = asfloat(genomes.Load(188+parentKind*224));
    const float _e434 = gauss(s_11);
    genomes.Store(188+slot_3*224, asuint(clamp((_e433 * exp(((_e434 * m_5) * 0.3))), 2.0, 15.0)));
    Genome _e443 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(parentKind*224+0+0)), asuint(genomes.Load4(parentKind*224+0+16)), asuint(genomes.Load4(parentKind*224+0+32))), asuint(genomes.Load4(parentKind*224+48)), asfloat(genomes.Load(parentKind*224+64)), asfloat(genomes.Load(parentKind*224+68)), asfloat(genomes.Load(parentKind*224+72)), asfloat(genomes.Load(parentKind*224+76)), asfloat(genomes.Load(parentKind*224+80)), asfloat(genomes.Load(parentKind*224+84)), asfloat(genomes.Load(parentKind*224+88)), asfloat(genomes.Load(parentKind*224+92)), asfloat(genomes.Load(parentKind*224+96)), asfloat(genomes.Load(parentKind*224+100)), asfloat(genomes.Load(parentKind*224+104)), asfloat(genomes.Load(parentKind*224+108)), asfloat(genomes.Load(parentKind*224+112)), asfloat(genomes.Load(parentKind*224+116)), asfloat(genomes.Load(parentKind*224+120)), asfloat(genomes.Load(parentKind*224+124)), asfloat(genomes.Load(parentKind*224+128)), asfloat(genomes.Load(parentKind*224+132)), asfloat(genomes.Load(parentKind*224+136)), asfloat(genomes.Load(parentKind*224+140)), asfloat(genomes.Load(parentKind*224+144)), asfloat(genomes.Load(parentKind*224+148)), asfloat(genomes.Load(parentKind*224+152)), asuint(genomes.Load(parentKind*224+156)), asuint(genomes.Load(parentKind*224+160)), asuint(genomes.Load(parentKind*224+164)), asfloat(genomes.Load(parentKind*224+168)), asuint(genomes.Load(parentKind*224+172)), asfloat(genomes.Load(parentKind*224+176)), asfloat(genomes.Load(parentKind*224+180)), asfloat(genomes.Load(parentKind*224+184)), asfloat(genomes.Load(parentKind*224+188)), asfloat(genomes.Load4(parentKind*224+192)), asfloat(genomes.Load4(parentKind*224+208)));
    const float _e444 = thermoOf(_e443);
    const float _e445 = gauss(s_11);
    thermo = clamp((_e444 + ((_e445 * m_5) * 0.15)), 0.0, 1.0);
    const float _e454 = rnd(s_11);
    if ((_e454 < (m_5 * 0.1))) {
        const float _e458 = rnd(s_11);
        float _e462 = thermo;
        thermo = ((_e462 < 0.05) ? lerp(0.3, 0.7, _e458) : 0.0);
    }
    uint _e469 = asuint(genomes.Load(12+48+parentKind*224));
    const float4 _e471 = g4_(s_11);
    gw = clamp(((float4(_e469 & 0xFF, _e469 >> 8 & 0xFF, _e469 >> 16 & 0xFF, _e469 >> 24) / 255.0) + ((_e471 * m_5) * 0.35)), (0.0).xxxx, (1.0).xxxx);
    float _e483 = thermo;
    gw.x = _e483;
    float4 _e486 = gw;
    genomes.Store(12+48+slot_3*224, asuint((uint(round(clamp(_e486[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e486[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e486[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e486[3], 0.0, 1.0) * 255.0)) << 24)));
    const float _e488 = rnd(s_11);
    if ((_e488 < (m_5 * 0.2))) {
        const float _e492 = rnd(s_11);
        uint k_30 = min(naga_f2u32((_e492 * 6.0)), 5u);
        const float _e498 = rnd(s_11);
        uint v_12 = naga_f2u32(((_e498 * 255.0) + 0.5));
        if ((k_30 < 3u)) {
            uint _e510 = asuint(genomes.Load(k_30*4+48+slot_3*224));
            genomes.Store(k_30*4+48+slot_3*224, asuint(((_e510 & 16777215u) | (v_12 << 24u))));
        } else {
            uint sh_1 = (8u * (k_30 - 2u));
            uint _e524 = asuint(genomes.Load(12+48+slot_3*224));
            genomes.Store(12+48+slot_3*224, asuint(((_e524 & ~((255u << sh_1))) | (v_12 << sh_1))));
        }
    }
    float _e535 = asfloat(genomes.Load(0+192+parentKind*224));
    const float _e536 = gauss(s_11);
    genomes.Store(0+192+slot_3*224, asuint(clamp((_e535 + ((_e536 * m_5) * 0.1)), 0.0, 0.6)));
    const float _e544 = rnd(s_11);
    if ((_e544 < (m_5 * 0.1))) {
        const float _e550 = rnd(s_11);
        float _e556 = asfloat(genomes.Load(0+192+slot_3*224));
        genomes.Store(0+192+slot_3*224, asuint(((_e556 < 0.05) ? lerp(0.15, 0.5, _e550) : 0.0)));
    }
    float _e565 = asfloat(genomes.Load(4+192+parentKind*224));
    const float _e566 = gauss(s_11);
    genomes.Store(4+192+slot_3*224, asuint(clamp((_e565 * exp(((_e566 * m_5) * 0.3))), 0.3, 3.0)));
    float _e579 = asfloat(genomes.Load(8+192+parentKind*224));
    const float _e580 = gauss(s_11);
    genomes.Store(8+192+slot_3*224, asuint(clamp((_e579 + ((_e580 * m_5) * 0.2)), 0.2, 1.6)));
    float _e592 = asfloat(genomes.Load(12+192+parentKind*224));
    genomes.Store(12+192+slot_3*224, asuint(_e592));
    const float _e593 = rnd(s_11);
    if ((_e593 < (m_5 * 0.1))) {
        float _e601 = asfloat(genomes.Load(12+192+slot_3*224));
        genomes.Store(12+192+slot_3*224, asuint((1.0 - _e601)));
    }
    float _e608 = asfloat(genomes.Load(0+208+parentKind*224));
    const float _e609 = gauss(s_11);
    genomes.Store(0+208+slot_3*224, asuint(clamp((_e608 + ((_e609 * m_5) * 0.15)), 0.0, 1.0)));
    const float _e617 = rnd(s_11);
    if ((_e617 < (m_5 * 0.1))) {
        const float _e623 = rnd(s_11);
        float _e629 = asfloat(genomes.Load(0+208+slot_3*224));
        genomes.Store(0+208+slot_3*224, asuint(((_e629 < 0.05) ? lerp(0.3, 1.0, _e623) : 0.0)));
    }
    float _e638 = asfloat(genomes.Load(4+208+parentKind*224));
    const float _e639 = gauss(s_11);
    genomes.Store(4+208+slot_3*224, asuint(clamp((_e638 + ((_e639 * m_5) * 0.2)), 0.0, 1.0)));
    float _e651 = asfloat(genomes.Load(8+208+parentKind*224));
    const float _e652 = gauss(s_11);
    genomes.Store(8+208+slot_3*224, asuint(clamp((_e651 + ((_e652 * m_5) * 0.15)), -1.0, 1.0)));
    const float _e660 = rnd(s_11);
    if ((_e660 < (m_5 * 0.1))) {
        const float _e666 = rnd(s_11);
        float _e672 = asfloat(genomes.Load(8+208+slot_3*224));
        genomes.Store(8+208+slot_3*224, asuint(((abs(_e672) < 0.05) ? lerp(-0.6, 1.0, _e666) : 0.0)));
    }
    float _e682 = asfloat(genomes.Load(12+208+parentKind*224));
    const float _e683 = gauss(s_11);
    genomes.Store(12+208+slot_3*224, asuint(clamp((_e682 + ((_e683 * m_5) * 0.1)), 0.0, 1.0)));
    const float _e691 = rnd(s_11);
    if ((_e691 < (m_5 * 0.1))) {
        const float _e697 = rnd(s_11);
        float _e703 = asfloat(genomes.Load(12+208+slot_3*224));
        genomes.Store(12+208+slot_3*224, asuint(((_e703 < 0.5) ? lerp(0.5, 1.0, _e697) : 0.0)));
    }
    uint _e710 = asuint(genomes.Load(164+parentKind*224));
    genomes.Store(160+slot_3*224, asuint(_e710));
    uint _e715; ledger.InterlockedAdd(4, 1u, _e715);
    genomes.Store(164+slot_3*224, asuint((_e715 + 1u)));
    float _e721 = sim.time;
    genomes.Store(168+slot_3*224, asuint(_e721));
    uint _e724 = asuint(genomes.Load(172+parentKind*224));
    genomes.Store(172+slot_3*224, asuint((_e724 + 1u)));
    finalize(slot_3);
    return;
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

uint keepBond(uint i_7, uint j_2, Particle p_23)
{
    bool local_183 = (bool)0;
    bool local_184 = (bool)0;
    bool local_185 = (bool)0;
    float2 d_8 = (float2)0;

    uint _e5 = sim.count;
    if (!((j_2 >= _e5))) {
        local_183 = (j_2 == i_7);
    } else {
        local_183 = true;
    }
    bool _e12 = local_183;
    if (_e12) {
        return NONE;
    }
    Particle q_3 = ConstructParticle(asfloat(sortedFull.Load2(j_2*40+0)), asfloat(sortedFull.Load2(j_2*40+8)), asuint(sortedFull.Load(j_2*40+16)), asfloat(sortedFull.Load(j_2*40+20)), asfloat(sortedFull.Load(j_2*40+24)), asuint(sortedFull.Load(j_2*40+28)), asuint(sortedFull.Load(j_2*40+32)), asuint(sortedFull.Load(j_2*40+36)));
    if ((q_3.kind != p_23.kind)) {
        return NONE;
    }
    if (((q_3.info & 15u) == CYST)) {
        return NONE;
    }
    if (((q_3.info & JELLY_TORN) != 0u)) {
        const uint _e35 = genOf(q_3.info);
        local_184 = (_e35 < 20u);
    } else {
        local_184 = false;
    }
    bool _e39 = local_184;
    if (_e39) {
        uint _e47 = asuint(genomes.Load(0+48+q_3.kind*224));
        local_185 = (_e47 < 2147483648u);
    } else {
        local_185 = false;
    }
    bool _e51 = local_185;
    if (_e51) {
        return NONE;
    }
    d_8 = (q_3.pos - p_23.pos);
    float2 _e57 = d_8;
    float2 _e60 = sim.world;
    float2 _e61 = d_8;
    float2 _e64 = sim.world;
    d_8 = (_e57 - (_e60 * round((_e61 / _e64))));
    float2 _e69 = d_8;
    float2 _e70 = d_8;
    if ((dot(_e69, _e70) > 0.275625)) {
        return NONE;
    }
    float2 _e76 = d_8;
    const bool _e77 = cutAcross(p_23.pos, _e76);
    if (_e77) {
        return NONE;
    }
    return j_2;
}

float3 bondStiff(float2 e_4, float l_2, float r_7, float bendT)
{
    float2 u_8 = (e_4 / (max(l_2, 0.0001)).xx);
    float a_7 = ((r_7 - bendT) / max(l_2, 0.0001));
    return float3(((1.0 - a_7) + ((a_7 * u_8.x) * u_8.x)), ((a_7 * u_8.x) * u_8.y), ((1.0 - a_7) + ((a_7 * u_8.y) * u_8.y)));
}

float restTo(uint j_3, float size, uint role, float tight)
{
    if ((j_3 == NONE)) {
        return 0.0;
    }
    uint info_9 = asuint(sortedFull.Load(36+j_3*40));
    const uint _e13 = roleOf(info_9);
    const uint _e21 = orderOf(info_9);
    return lerp(0.231, ((0.0765 * size) * (2.0 - (0.12 * float((role + _e13))))), ((_e21 == 2u) ? 1.0 : tight));
}

float2 feedOf(uint m_1, Grow gr_3, float keep, float rate)
{
    uint have = 0u;
    float n_2 = 0.0;
    uint k_18 = 0u;
    bool local_186 = (bool)0;
    float2 d_9 = (float2)0;
    bool local_187 = (bool)0;
    bool local_188 = (bool)0;
    bool local_189 = (bool)0;

    Particle q_4 = ConstructParticle(asfloat(sortedFull.Load2(m_1*40+0)), asfloat(sortedFull.Load2(m_1*40+8)), asuint(sortedFull.Load(m_1*40+16)), asfloat(sortedFull.Load(m_1*40+20)), asfloat(sortedFull.Load(m_1*40+24)), asuint(sortedFull.Load(m_1*40+28)), asuint(sortedFull.Load(m_1*40+32)), asuint(sortedFull.Load(m_1*40+36)));
    uint2 loop_bound_15 = uint2(4294967295u, 4294967295u);
    bool loop_init_13 = true;
    while(true) {
        if (all(loop_bound_15 == uint2(0u, 0u))) { break; }
        loop_bound_15 -= uint2(loop_bound_15.y == 0u, 1u);
        if (!loop_init_13) {
            uint _e84 = k_18;
            k_18 = (_e84 + 1u);
        }
        loop_init_13 = false;
        uint _e13 = k_18;
        const uint _e14 = backN(m_1);
        if ((_e13 < _e14)) {
        } else {
            break;
        }
        {
            uint _e17 = k_18;
            const uint _e19 = backOf(m_1, (1u + _e17));
            uint _e22 = sim.count;
            if (!((_e19 >= _e22))) {
                local_186 = (_e19 == m_1);
            } else {
                local_186 = true;
            }
            bool _e29 = local_186;
            if (_e29) {
                continue;
            }
            Particle o_6 = ConstructParticle(asfloat(sortedFull.Load2(_e19*40+0)), asfloat(sortedFull.Load2(_e19*40+8)), asuint(sortedFull.Load(_e19*40+16)), asfloat(sortedFull.Load(_e19*40+20)), asfloat(sortedFull.Load(_e19*40+24)), asuint(sortedFull.Load(_e19*40+28)), asuint(sortedFull.Load(_e19*40+32)), asuint(sortedFull.Load(_e19*40+36)));
            d_9 = (o_6.pos - q_4.pos);
            float2 _e37 = d_9;
            float2 _e40 = sim.world;
            float2 _e41 = d_9;
            float2 _e44 = sim.world;
            d_9 = (_e37 - (_e40 * round((_e41 / _e44))));
            if ((o_6.kind == q_4.kind)) {
                local_187 = ((o_6.info & 15u) != CYST);
            } else {
                local_187 = false;
            }
            bool _e60 = local_187;
            if (_e60) {
                float2 _e63 = d_9;
                float2 _e64 = d_9;
                local_188 = (dot(_e63, _e64) <= 0.275625);
            } else {
                local_188 = false;
            }
            bool _e69 = local_188;
            if (_e69) {
                uint _e70 = have;
                const uint _e73 = turnOf(o_6.info);
                have = (_e70 | (1u << _e73));
                if ((o_6.energy < (2.0 * keep))) {
                    float _e80 = n_2;
                    n_2 = (_e80 + 1.0);
                }
            }
        }
    }
    float _e86 = n_2;
    if (!((_e86 == 0.0))) {
        const uint _e93 = genOf(q_4.info);
        const uint _e95 = orderOf(q_4.info);
        const uint _e96 = growWants(gr_3, _e93, _e95);
        uint _e97 = have;
        local_189 = ((_e96 & ~(_e97)) != 0u);
    } else {
        local_189 = true;
    }
    bool _e103 = local_189;
    if (_e103) {
        return (0.0).xx;
    }
    float all_ = (rate * max((q_4.energy - keep), 0.0));
    float _e111 = n_2;
    return float2((all_ / _e111), all_);
}

bool treeCellAt(uint x_9)
{
    bool local_190 = (bool)0;
    bool local_191 = (bool)0;

    Particle q_5 = ConstructParticle(asfloat(sortedFull.Load2(x_9*40+0)), asfloat(sortedFull.Load2(x_9*40+8)), asuint(sortedFull.Load(x_9*40+16)), asfloat(sortedFull.Load(x_9*40+20)), asfloat(sortedFull.Load(x_9*40+24)), asuint(sortedFull.Load(x_9*40+28)), asuint(sortedFull.Load(x_9*40+32)), asuint(sortedFull.Load(x_9*40+36)));
    Genome g_15 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(q_5.kind*224+0+0)), asuint(genomes.Load4(q_5.kind*224+0+16)), asuint(genomes.Load4(q_5.kind*224+0+32))), asuint(genomes.Load4(q_5.kind*224+48)), asfloat(genomes.Load(q_5.kind*224+64)), asfloat(genomes.Load(q_5.kind*224+68)), asfloat(genomes.Load(q_5.kind*224+72)), asfloat(genomes.Load(q_5.kind*224+76)), asfloat(genomes.Load(q_5.kind*224+80)), asfloat(genomes.Load(q_5.kind*224+84)), asfloat(genomes.Load(q_5.kind*224+88)), asfloat(genomes.Load(q_5.kind*224+92)), asfloat(genomes.Load(q_5.kind*224+96)), asfloat(genomes.Load(q_5.kind*224+100)), asfloat(genomes.Load(q_5.kind*224+104)), asfloat(genomes.Load(q_5.kind*224+108)), asfloat(genomes.Load(q_5.kind*224+112)), asfloat(genomes.Load(q_5.kind*224+116)), asfloat(genomes.Load(q_5.kind*224+120)), asfloat(genomes.Load(q_5.kind*224+124)), asfloat(genomes.Load(q_5.kind*224+128)), asfloat(genomes.Load(q_5.kind*224+132)), asfloat(genomes.Load(q_5.kind*224+136)), asfloat(genomes.Load(q_5.kind*224+140)), asfloat(genomes.Load(q_5.kind*224+144)), asfloat(genomes.Load(q_5.kind*224+148)), asfloat(genomes.Load(q_5.kind*224+152)), asuint(genomes.Load(q_5.kind*224+156)), asuint(genomes.Load(q_5.kind*224+160)), asuint(genomes.Load(q_5.kind*224+164)), asfloat(genomes.Load(q_5.kind*224+168)), asuint(genomes.Load(q_5.kind*224+172)), asfloat(genomes.Load(q_5.kind*224+176)), asfloat(genomes.Load(q_5.kind*224+180)), asfloat(genomes.Load(q_5.kind*224+184)), asfloat(genomes.Load(q_5.kind*224+188)), asfloat(genomes.Load4(q_5.kind*224+192)), asfloat(genomes.Load4(q_5.kind*224+208)));
    if ((g_15.adhesion > 0.15)) {
        if (!((g_15.dev.x >= 2147483648u))) {
            const bool _e21 = tailCell(g_15, q_5.info);
            local_191 = _e21;
        } else {
            local_191 = true;
        }
        bool _e23 = local_191;
        local_190 = _e23;
    } else {
        local_190 = false;
    }
    bool _e25 = local_190;
    return _e25;
}

uint treeMom(uint x_10)
{
    bool local_192 = (bool)0;
    bool local_193 = (bool)0;
    float2 d_10 = (float2)0;

    const uint2 _e1 = bondsOf(x_10);
    uint m_6 = _e1.x;
    uint _e5 = sim.count;
    if (!((m_6 >= _e5))) {
        local_192 = (m_6 == x_10);
    } else {
        local_192 = true;
    }
    bool _e12 = local_192;
    if (!(_e12)) {
        uint _e19 = asuint(sortedFull.Load(16+m_6*40));
        uint _e23 = asuint(sortedFull.Load(16+x_10*40));
        local_193 = (_e19 != _e23);
    } else {
        local_193 = true;
    }
    bool _e26 = local_193;
    if (_e26) {
        return NONE;
    }
    float2 _e31 = asfloat(sortedFull.Load2(0+m_6*40));
    float2 _e35 = asfloat(sortedFull.Load2(0+x_10*40));
    d_10 = (_e31 - _e35);
    float2 _e38 = d_10;
    float2 _e41 = sim.world;
    float2 _e42 = d_10;
    float2 _e45 = sim.world;
    d_10 = (_e38 - (_e41 * round((_e42 / _e45))));
    float2 _e50 = d_10;
    float2 _e51 = d_10;
    if ((dot(_e50, _e51) > 0.275625)) {
        return NONE;
    }
    return m_6;
}

uint treeKid(uint x_11, uint k_19)
{
    bool local_194 = (bool)0;
    bool local_195 = (bool)0;

    const uint _e2 = backN(x_11);
    if ((k_19 >= _e2)) {
        return NONE;
    }
    const uint _e7 = backOf(x_11, (1u + k_19));
    uint _e10 = sim.count;
    if (!((_e7 >= _e10))) {
        local_194 = (_e7 == x_11);
    } else {
        local_194 = true;
    }
    bool _e17 = local_194;
    if (!(_e17)) {
        const uint _e21 = treeMom(_e7);
        local_195 = (_e21 != x_11);
    } else {
        local_195 = true;
    }
    bool _e24 = local_195;
    if (_e24) {
        return NONE;
    }
    return _e7;
}

float2 treePos(uint x_12)
{
    bool local_196 = (bool)0;

    if (SUBSTEP) {
        uint _e5 = subK;
        local_196 = (_e5 > 0u);
    } else {
        local_196 = false;
    }
    bool _e9 = local_196;
    if (_e9) {
        const bool _e10 = subMoved(x_12);
        if (_e10) {
            uint _e12 = subK;
            const float4 _e13 = subState(x_12, _e12);
            return _e13.xy;
        }
        float2 _e18 = asfloat(sortedFull.Load2(0+x_12*40));
        float2 _e22 = asfloat(sortedFull.Load2(8+x_12*40));
        uint _e24 = subK;
        float _e28 = sim.dt;
        uint _e32 = sim.ticks;
        return (_e18 + (_e22 * ((float(_e24) * _e28) / float(_e32))));
    }
    float2 _e40 = asfloat(sortedFull.Load2(0+x_12*40));
    return _e40;
}

float2 treeVel(uint x_13)
{
    bool local_197 = (bool)0;
    bool local_198 = (bool)0;

    if (SUBSTEP) {
        uint _e5 = subK;
        local_197 = (_e5 > 0u);
    } else {
        local_197 = false;
    }
    bool _e9 = local_197;
    if (_e9) {
        const bool _e12 = subMoved(x_13);
        local_198 = _e12;
    } else {
        local_198 = false;
    }
    bool _e14 = local_198;
    if (_e14) {
        uint _e16 = subK;
        const float4 _e17 = subState(x_13, _e16);
        return _e17.zw;
    }
    float2 _e22 = asfloat(sortedFull.Load2(8+x_13*40));
    return _e22;
}

float2 treeRel(uint a_3, uint b_2)
{
    float2 d_11 = (float2)0;

    const float2 _e2 = treePos(b_2);
    const float2 _e3 = treePos(a_3);
    d_11 = (_e2 - _e3);
    float2 _e6 = d_11;
    float2 _e9 = sim.world;
    float2 _e10 = d_11;
    float2 _e13 = sim.world;
    d_11 = (_e6 - (_e9 * round((_e10 / _e13))));
    float2 _e18 = d_11;
    return _e18;
}

uint treeArm(uint x_14)
{
    uint best = NONE;
    uint bestId = NONE;
    uint k_20 = 0u;
    bool local_199 = (bool)0;

    const uint _e1 = treeMom(x_14);
    if ((_e1 != NONE)) {
        return _e1;
    }
    uint2 loop_bound_16 = uint2(4294967295u, 4294967295u);
    bool loop_init_14 = true;
    while(true) {
        if (all(loop_bound_16 == uint2(0u, 0u))) { break; }
        loop_bound_16 -= uint2(loop_bound_16.y == 0u, 1u);
        if (!loop_init_14) {
            uint _e32 = k_20;
            k_20 = (_e32 + 1u);
        }
        loop_init_14 = false;
        uint _e10 = k_20;
        if ((_e10 < 3u)) {
        } else {
            break;
        }
        {
            uint _e13 = k_20;
            const uint _e14 = treeKid(x_14, _e13);
            if ((_e14 != NONE)) {
                uint _e22 = asuint(sortedFull.Load(28+_e14*40));
                uint _e23 = bestId;
                local_199 = (_e22 < _e23);
            } else {
                local_199 = false;
            }
            bool _e26 = local_199;
            if (_e26) {
                best = _e14;
                uint _e30 = asuint(sortedFull.Load(28+_e14*40));
                bestId = _e30;
            }
        }
    }
    uint _e34 = best;
    return _e34;
}

float turnOfCell(Grow gr_4, uint x_15)
{
    Particle q_6 = ConstructParticle(asfloat(sortedFull.Load2(x_15*40+0)), asfloat(sortedFull.Load2(x_15*40+8)), asuint(sortedFull.Load(x_15*40+16)), asfloat(sortedFull.Load(x_15*40+20)), asfloat(sortedFull.Load(x_15*40+24)), asuint(sortedFull.Load(x_15*40+28)), asuint(sortedFull.Load(x_15*40+32)), asuint(sortedFull.Load(x_15*40+36)));
    const uint _e6 = turnOf(q_6.info);
    const uint _e8 = genOf(q_6.info);
    const float _e9 = turnAngle(gr_4, _e6, _e8);
    return _e9;
}

float4 bendAt(Grow gr_5, uint m_2, uint a_4, uint b_3)
{
    float e_5 = (float)0;

    const float2 _e4 = treeRel(m_2, a_4);
    const float2 _e5 = treeRel(m_2, b_3);
    const float _e6 = turnOfCell(gr_5, b_3);
    const float _e7 = turnOfCell(gr_5, a_4);
    const float _e9 = turnOfCell(gr_5, b_3);
    const uint _e12 = treeMom(m_2);
    float want = ((a_4 == _e12) ? (3.1415927 + _e9) : (_e6 - _e7));
    const float _e23 = atan2z(((_e4.x * _e5.y) - (_e4.y * _e5.x)), dot(_e4, _e5));
    e_5 = (_e23 - want);
    float _e26 = e_5;
    float _e27 = e_5;
    e_5 = (_e26 - (6.2831855 * round((_e27 / 6.2831855))));
    float _e34 = e_5;
    float s_19 = ((_e34 * length(_e4)) * length(_e5));
    return float4((float2(-(_e4.y), _e4.x) * (s_19 / max(dot(_e4, _e4), 1e-8))), (float2(_e5.y, -(_e5.x)) * (s_19 / max(dot(_e5, _e5), 1e-8))));
}

float2 bendOn(uint i_8, Grow gr_6)
{
    float2 F = (0.0).xx;
    uint k_21 = 0u;
    bool local_200 = (bool)0;
    uint k2_ = (uint)0;
    bool local_201 = (bool)0;
    uint k_22 = 0u;
    bool local_202 = (bool)0;

    const uint _e5 = treeArm(i_8);
    const uint _e6 = treeMom(i_8);
    uint2 loop_bound_17 = uint2(4294967295u, 4294967295u);
    bool loop_init_15 = true;
    while(true) {
        if (all(loop_bound_17 == uint2(0u, 0u))) { break; }
        loop_bound_17 -= uint2(loop_bound_17.y == 0u, 1u);
        if (!loop_init_15) {
            uint _e46 = k_21;
            k_21 = (_e46 + 1u);
        }
        loop_init_15 = false;
        uint _e9 = k_21;
        if ((_e9 < 3u)) {
        } else {
            break;
        }
        {
            uint _e12 = k_21;
            const uint _e13 = treeKid(i_8, _e12);
            if ((_e13 == NONE)) {
                continue;
            }
            if ((_e5 != NONE)) {
                local_200 = (_e13 != _e5);
            } else {
                local_200 = false;
            }
            bool _e22 = local_200;
            if (_e22) {
                const float4 _e23 = bendAt(gr_6, i_8, _e5, _e13);
                float2 _e24 = F;
                F = (_e24 - (_e23.xy + _e23.zw));
            }
            k2_ = 0u;
            uint2 loop_bound_18 = uint2(4294967295u, 4294967295u);
            bool loop_init_16 = true;
            while(true) {
                if (all(loop_bound_18 == uint2(0u, 0u))) { break; }
                loop_bound_18 -= uint2(loop_bound_18.y == 0u, 1u);
                if (!loop_init_16) {
                    uint _e43 = k2_;
                    k2_ = (_e43 + 1u);
                }
                loop_init_16 = false;
                uint _e31 = k2_;
                if ((_e31 < 3u)) {
                } else {
                    break;
                }
                {
                    uint _e34 = k2_;
                    const uint _e35 = treeKid(_e13, _e34);
                    if ((_e35 != NONE)) {
                        float2 _e38 = F;
                        const float4 _e39 = bendAt(gr_6, _e13, i_8, _e35);
                        F = (_e38 + _e39.xy);
                    }
                }
            }
        }
    }
    if ((_e6 != NONE)) {
        const bool _e52 = treeCellAt(_e6);
        local_201 = _e52;
    } else {
        local_201 = false;
    }
    bool _e54 = local_201;
    if (_e54) {
        const uint _e55 = treeArm(_e6);
        if ((_e55 != i_8)) {
            float2 _e57 = F;
            const float4 _e58 = bendAt(gr_6, _e6, _e55, i_8);
            F = (_e57 + _e58.zw);
        } else {
            uint2 loop_bound_19 = uint2(4294967295u, 4294967295u);
            bool loop_init_17 = true;
            while(true) {
                if (all(loop_bound_19 == uint2(0u, 0u))) { break; }
                loop_bound_19 -= uint2(loop_bound_19.y == 0u, 1u);
                if (!loop_init_17) {
                    uint _e80 = k_22;
                    k_22 = (_e80 + 1u);
                }
                loop_init_17 = false;
                uint _e63 = k_22;
                if ((_e63 < 3u)) {
                } else {
                    break;
                }
                {
                    uint _e66 = k_22;
                    const uint _e67 = treeKid(_e6, _e66);
                    if ((_e67 != NONE)) {
                        local_202 = (_e67 != i_8);
                    } else {
                        local_202 = false;
                    }
                    bool _e74 = local_202;
                    if (_e74) {
                        float2 _e75 = F;
                        const float4 _e76 = bendAt(gr_6, _e6, i_8, _e67);
                        F = (_e75 + _e76.xy);
                    }
                }
            }
        }
    }
    float2 _e82 = F;
    return _e82;
}

float beatSpeed(Grow gr_7, float size_1, uint gen_2, float t_5, float ph_1)
{
    return ((min((((gr_7.beat.x * 0.96) * gr_7.beat.y) / max(gr_7.beat.z, 0.05)), 4.0) * size_1) * cos((((gr_7.beat.y * t_5) + ph_1) - (gr_7.beat.z * float(gen_2)))));
}

int naga_neg(int val) {
    return asint(-asuint(val));
}

float beatFold(float w_1)
{
    bool local_203 = (bool)0;

    uint b_8 = asuint((abs(w_1) / 6.2831855));
    int k_31 = asint(asuint(int(135)) - asuint(int((b_8 >> 23u))));
    if (!((k_31 <= int(0)))) {
        local_203 = (k_31 >= int(32));
    } else {
        local_203 = true;
    }
    bool _e18 = local_203;
    if (_e18) {
        return 0.0;
    }
    uint m_7 = ((b_8 & 8388607u) | 8388608u);
    uint _e30 = sim.wraps.x;
    return ((float(sign(w_1)) * 6.2831855) * ldexp(float(((m_7 * _e30) & ((1u << uint(k_31)) - 1u))), naga_neg(k_31)));
}

float treeDeg(uint x_16)
{
    bool local_204 = (bool)0;

    const uint2 _e1 = bondsOf(x_16);
    uint m_8 = _e1.x;
    const uint _e3 = backN(x_16);
    uint _e7 = sim.count;
    if ((m_8 < _e7)) {
        local_204 = (m_8 != x_16);
    } else {
        local_204 = false;
    }
    bool _e13 = local_204;
    return max(2.0, (float(_e3) + float(_e13)));
}

float2 beatPull(uint i_9, Grow gr_8, float size_2, float2 vD, float fr0_)
{
    float2 dv = (0.0).xx;
    uint k_23 = 0u;
    bool local_205 = (bool)0;
    bool local_206 = (bool)0;
    float slack = (float)0;

    uint info_10 = asuint(sortedFull.Load(36+i_9*40));
    float _e11 = sim.time;
    float _e14 = sim.dt;
    float _e20 = sim.time;
    float _e23 = sim.dt;
    uint _e26 = subK;
    float _e32 = sim.dt;
    uint _e36 = sim.ticks;
    float tm = (SUBSTEP ? ((_e20 - _e23) + (((float(_e26) + 0.5) * _e32) / float(_e36))) : (_e11 - (0.5 * _e14)));
    const uint _e42 = orderOf(info_10);
    float tg = ((_e42 == 2u) ? 1.3 : 1.0);
    const float _e50 = beatFold(gr_8.beat.y);
    const uint _e51 = genOf(info_10);
    const float _e52 = beatSpeed(gr_8, size_2, _e51, tm, _e50);
    float si = (_e52 * tg);
    const float _e54 = treeDeg(i_9);
    const float2 _e55 = treeVel(i_9);
    uint2 loop_bound_20 = uint2(4294967295u, 4294967295u);
    bool loop_init_18 = true;
    while(true) {
        if (all(loop_bound_20 == uint2(0u, 0u))) { break; }
        loop_bound_20 -= uint2(loop_bound_20.y == 0u, 1u);
        if (!loop_init_18) {
            uint _e155 = k_23;
            k_23 = (_e155 + 1u);
        }
        loop_init_18 = false;
        uint _e61 = k_23;
        if ((_e61 < 4u)) {
        } else {
            break;
        }
        {
            uint _e64 = k_23;
            const uint _e67 = treeKid(i_9, (_e64 - 1u));
            const uint _e68 = treeMom(i_9);
            uint _e69 = k_23;
            uint j_6 = ((_e69 == 0u) ? _e68 : _e67);
            if (!((j_6 == NONE))) {
                uint _e78 = k_23;
                if ((_e78 == 0u)) {
                    const bool _e83 = treeCellAt(j_6);
                    local_206 = !(_e83);
                } else {
                    local_206 = false;
                }
                bool _e86 = local_206;
                local_205 = _e86;
            } else {
                local_205 = true;
            }
            bool _e88 = local_205;
            if (_e88) {
                continue;
            }
            const float2 _e89 = treeRel(i_9, j_6);
            const float2 _e90 = treeRel(j_6, i_9);
            uint _e91 = k_23;
            float2 a_8 = ((_e91 == 0u) ? _e90 : _e89);
            float2 n_6 = (float2(-(a_8.y), a_8.x) / (max(length(a_8), 1e-6)).xx);
            uint _e107 = asuint(sortedFull.Load(36+j_6*40));
            const uint _e108 = genOf(_e107);
            const float _e109 = beatSpeed(gr_8, size_2, _e108, tm, _e50);
            float sj = (_e109 * tg);
            slack = smoothstep(1.6, 1.3, (length(a_8) / (0.153 * size_2)));
            float _e119 = slack;
            const float _e120 = willOf(info_10);
            uint _e124 = asuint(sortedFull.Load(36+j_6*40));
            const float _e125 = willOf(_e124);
            slack = (_e119 * (0.5 * (_e120 + _e125)));
            const float2 _e130 = treeVel(j_6);
            float2 u_9 = float2(n_6.y, -(n_6.x));
            float2 _e135 = dv;
            float _e139 = slack;
            const float _e148 = treeDeg(j_6);
            dv = (_e135 + (((n_6 * (dot((_e130 - _e55), n_6) + ((si - sj) * _e139))) + (u_9 * dot(((_e130 * fr0_) - vD), u_9))) * (2.0 / max(_e54, _e148))));
        }
    }
    float2 _e157 = dv;
    return (_e157 * 0.25);
}

uint backAt(uint i_10, uint k_24, Particle p_24, uint n1_1, uint n2_1)
{
    bool local_207 = (bool)0;

    const uint _e7 = backOf(i_10, (1u + k_24));
    const uint _e8 = keepBond(i_10, _e7, p_24);
    if (!((_e8 == n1_1))) {
        local_207 = (_e8 == n2_1);
    } else {
        local_207 = true;
    }
    bool _e16 = local_207;
    return (_e16 ? NONE : _e8);
}

float2 tailBases(uint i_11, Particle p_25, uint n1_2, uint n2_2, uint nBack)
{
    float2 F_1 = (0.0).xx;
    uint k_25 = 0u;
    bool local_208 = (bool)0;
    bool local_209 = (bool)0;
    uint k2_1 = (uint)0;

    uint2 loop_bound_21 = uint2(4294967295u, 4294967295u);
    bool loop_init_19 = true;
    while(true) {
        if (all(loop_bound_21 == uint2(0u, 0u))) { break; }
        loop_bound_21 -= uint2(loop_bound_21.y == 0u, 1u);
        if (!loop_init_19) {
            uint _e64 = k_25;
            k_25 = (_e64 + 1u);
        }
        loop_init_19 = false;
        uint _e10 = k_25;
        if ((_e10 < nBack)) {
        } else {
            break;
        }
        {
            uint _e12 = k_25;
            const uint _e13 = backAt(i_11, _e12, p_25, n1_2, n2_2);
            if (!((_e13 == NONE))) {
                uint _e22 = asuint(sortedFull.Load(36+_e13*40));
                const uint _e23 = orderOf(_e22);
                local_208 = (_e23 != 2u);
            } else {
                local_208 = true;
            }
            bool _e27 = local_208;
            if (!(_e27)) {
                const uint _e31 = treeMom(_e13);
                local_209 = (_e31 != i_11);
            } else {
                local_209 = true;
            }
            bool _e34 = local_209;
            if (_e34) {
                continue;
            }
            uint _e39 = asuint(sortedFull.Load(16+_e13*40));
            Genome _e41 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e39*224+0+0)), asuint(genomes.Load4(_e39*224+0+16)), asuint(genomes.Load4(_e39*224+0+32))), asuint(genomes.Load4(_e39*224+48)), asfloat(genomes.Load(_e39*224+64)), asfloat(genomes.Load(_e39*224+68)), asfloat(genomes.Load(_e39*224+72)), asfloat(genomes.Load(_e39*224+76)), asfloat(genomes.Load(_e39*224+80)), asfloat(genomes.Load(_e39*224+84)), asfloat(genomes.Load(_e39*224+88)), asfloat(genomes.Load(_e39*224+92)), asfloat(genomes.Load(_e39*224+96)), asfloat(genomes.Load(_e39*224+100)), asfloat(genomes.Load(_e39*224+104)), asfloat(genomes.Load(_e39*224+108)), asfloat(genomes.Load(_e39*224+112)), asfloat(genomes.Load(_e39*224+116)), asfloat(genomes.Load(_e39*224+120)), asfloat(genomes.Load(_e39*224+124)), asfloat(genomes.Load(_e39*224+128)), asfloat(genomes.Load(_e39*224+132)), asfloat(genomes.Load(_e39*224+136)), asfloat(genomes.Load(_e39*224+140)), asfloat(genomes.Load(_e39*224+144)), asfloat(genomes.Load(_e39*224+148)), asfloat(genomes.Load(_e39*224+152)), asuint(genomes.Load(_e39*224+156)), asuint(genomes.Load(_e39*224+160)), asuint(genomes.Load(_e39*224+164)), asfloat(genomes.Load(_e39*224+168)), asuint(genomes.Load(_e39*224+172)), asfloat(genomes.Load(_e39*224+176)), asfloat(genomes.Load(_e39*224+180)), asfloat(genomes.Load(_e39*224+184)), asfloat(genomes.Load(_e39*224+188)), asfloat(genomes.Load4(_e39*224+192)), asfloat(genomes.Load4(_e39*224+208)));
            uint _e45 = asuint(sortedFull.Load(36+_e13*40));
            const Grow _e46 = growAt(_e41, _e45);
            k2_1 = 0u;
            uint2 loop_bound_22 = uint2(4294967295u, 4294967295u);
            bool loop_init_20 = true;
            while(true) {
                if (all(loop_bound_22 == uint2(0u, 0u))) { break; }
                loop_bound_22 -= uint2(loop_bound_22.y == 0u, 1u);
                if (!loop_init_20) {
                    uint _e61 = k2_1;
                    k2_1 = (_e61 + 1u);
                }
                loop_init_20 = false;
                uint _e49 = k2_1;
                if ((_e49 < 3u)) {
                } else {
                    break;
                }
                {
                    uint _e52 = k2_1;
                    const uint _e53 = treeKid(_e13, _e52);
                    if ((_e53 != NONE)) {
                        float2 _e56 = F_1;
                        const float4 _e57 = bendAt(_e46, _e13, i_11, _e53);
                        F_1 = (_e56 + _e57.xy);
                    }
                }
            }
        }
    }
    float2 _e66 = F_1;
    return _e66;
}

bool mealDue(uint fk, uint meal)
{
    bool local_210 = (bool)0;

    if (!((fk < FIRST_LIFE))) {
        float _e12 = asfloat(genomes.Load(152+fk*224));
        local_210 = (naga_mod(meal, ((_e12 > 0.4) ? 1u : 4u)) == 0u);
    } else {
        local_210 = true;
    }
    bool _e20 = local_210;
    return _e20;
}

bool mealMissed(uint fk_1, uint info_8, Genome g_13, float eatEff, float stoneN_1, float plantN_1, float animN_1, float rivals, uint4 sg, float full, inout uint s_12)
{
    bool local_211 = (bool)0;
    bool local_212 = (bool)0;
    bool local_213 = (bool)0;
    bool local_214 = (bool)0;
    bool local_215 = (bool)0;
    bool local_216 = (bool)0;
    bool local_217 = (bool)0;
    bool local_218 = (bool)0;
    bool local_219 = (bool)0;
    bool local_220 = (bool)0;
    bool local_221 = (bool)0;
    bool local_222 = (bool)0;
    bool local_223 = (bool)0;
    bool local_224 = (bool)0;
    bool local_225 = (bool)0;
    bool unrecognized = false;
    bool local_226 = (bool)0;
    bool local_227 = (bool)0;
    bool local_228 = (bool)0;
    bool local_229 = (bool)0;
    bool local_230 = (bool)0;
    bool local_231 = (bool)0;
    bool local_232 = (bool)0;
    bool local_233 = (bool)0;
    bool local_234 = (bool)0;
    bool local_235 = (bool)0;
    bool local_236 = (bool)0;
    bool local_237 = (bool)0;

    if ((fk_1 >= FIRST_LIFE)) {
        const float _e15 = rnd(s_12);
        float _e19 = asfloat(genomes.Load(176+fk_1*224));
        local_211 = ((_e15 * (1.0 + (1.0 * max(0.0, (_e19 - 0.15))))) > 1.0);
    } else {
        local_211 = false;
    }
    bool armored = local_211;
    uint image = ((info_8 >> 6u) & 1023u);
    if (true) {
        local_212 = (fk_1 >= FIRST_LIFE);
    } else {
        local_212 = false;
    }
    bool _e43 = local_212;
    if (_e43) {
        local_213 = (image != 0u);
    } else {
        local_213 = false;
    }
    bool _e49 = local_213;
    if (_e49) {
        local_214 = (image != fk_1);
    } else {
        local_214 = false;
    }
    bool _e54 = local_214;
    if (_e54) {
        const float _e57 = rnd(s_12);
        local_215 = (_e57 < 0.7);
    } else {
        local_215 = false;
    }
    bool unfamiliar = local_215;
    if (true) {
        local_216 = (fk_1 >= FIRST_LIFE);
    } else {
        local_216 = false;
    }
    bool _e68 = local_216;
    if (_e68) {
        const float _e71 = rnd(s_12);
        float _e83 = asfloat(genomes.Load(152+fk_1*224));
        local_217 = (_e71 >= min(1.0, ((eatEff * ((_e83 > 0.4) ? ((1.0 * g_13.dGlint) + (0.1 * g_13.dFlesh)) : g_13.dFlesh)) / 0.6)));
    } else {
        local_217 = false;
    }
    bool unskilled = local_217;
    if ((fk_1 >= FIRST_LIFE)) {
        const float _e99 = rnd(s_12);
        local_218 = (_e99 < min(0.6, (stoneN_1 * 0.12)));
    } else {
        local_218 = false;
    }
    bool sheltered = local_218;
    if (true) {
        local_219 = (fk_1 >= FIRST_LIFE);
    } else {
        local_219 = false;
    }
    bool _e113 = local_219;
    if (_e113) {
        float _e119 = asfloat(genomes.Load(152+fk_1*224));
        local_220 = (_e119 <= 0.4);
    } else {
        local_220 = false;
    }
    bool _e123 = local_220;
    if (_e123) {
        const float _e126 = rnd(s_12);
        local_221 = (_e126 < min(0.6, (plantN_1 * 0.25)));
    } else {
        local_221 = false;
    }
    bool hidden = local_221;
    if (true) {
        local_222 = (fk_1 == HUSK);
    } else {
        local_222 = false;
    }
    bool _e140 = local_222;
    if (_e140) {
        const float _e143 = rnd(s_12);
        local_223 = (_e143 >= min(1.0, ((eatEff * g_13.dHusk) / 1.0)));
    } else {
        local_223 = false;
    }
    bool fumbled = local_223;
    if (true) {
        local_224 = (fk_1 >= FIRST_LIFE);
    } else {
        local_224 = false;
    }
    bool _e159 = local_224;
    if (_e159) {
        const float _e162 = rnd(s_12);
        local_225 = ((_e162 * (1.0 + (0.6 * rivals))) > 1.0);
    } else {
        local_225 = false;
    }
    bool jostled = local_225;
    if (true) {
        local_226 = (fk_1 >= FIRST_LIFE);
    } else {
        local_226 = false;
    }
    bool _e180 = local_226;
    if (_e180) {
        uint4 ps = asuint(genomes.Load4(0+0+fk_1*224));
        const float _e188 = sdot(sg.z, ps.x);
        const float _e191 = sdot(sg.w, ps.y);
        float fit_1 = clamp(((_e188 + _e191) * 0.42), -1.0, 1.0);
        const float _e198 = rnd(s_12);
        unrecognized = (_e198 < (0.4 * (0.5 - (0.5 * fit_1))));
    }
    if (true) {
        local_227 = (fk_1 >= FIRST_LIFE);
    } else {
        local_227 = false;
    }
    bool _e212 = local_227;
    if (_e212) {
        float _e218 = asfloat(genomes.Load(152+fk_1*224));
        local_228 = (_e218 <= 0.4);
    } else {
        local_228 = false;
    }
    bool _e222 = local_228;
    if (_e222) {
        const float _e225 = rnd(s_12);
        local_229 = (_e225 >= clamp(((1.0 - full) / 1.0), 0.0, 1.0));
    } else {
        local_229 = false;
    }
    bool rested = local_229;
    if (!(armored)) {
        local_230 = unfamiliar;
    } else {
        local_230 = true;
    }
    bool _e240 = local_230;
    if (!(_e240)) {
        local_231 = unskilled;
    } else {
        local_231 = true;
    }
    bool _e245 = local_231;
    if (!(_e245)) {
        local_232 = sheltered;
    } else {
        local_232 = true;
    }
    bool _e250 = local_232;
    if (!(_e250)) {
        local_233 = hidden;
    } else {
        local_233 = true;
    }
    bool _e255 = local_233;
    if (!(_e255)) {
        local_234 = jostled;
    } else {
        local_234 = true;
    }
    bool _e260 = local_234;
    if (!(_e260)) {
        local_235 = fumbled;
    } else {
        local_235 = true;
    }
    bool _e265 = local_235;
    if (!(_e265)) {
        bool _e269 = unrecognized;
        local_236 = _e269;
    } else {
        local_236 = true;
    }
    bool _e271 = local_236;
    if (!(_e271)) {
        local_237 = rested;
    } else {
        local_237 = true;
    }
    bool _e276 = local_237;
    return _e276;
}

void diagAdd(uint dg, uint k_26, uint v_11)
{
    uint _e10; ledger.InterlockedAdd(((META_DIAG + (DIAG_STRIDE * dg)) + k_26)*4, v_11, _e10);
    return;
}

bool isAnimal(uint j_4)
{
    bool local_238 = (bool)0;
    bool local_239 = (bool)0;

    if ((j_4 != NONE)) {
        uint _e8 = asuint(sortedFull.Load(16+j_4*40));
        local_238 = (_e8 >= FIRST_LIFE);
    } else {
        local_238 = false;
    }
    bool _e12 = local_238;
    if (_e12) {
        uint _e19 = asuint(sortedFull.Load(16+j_4*40));
        float _e22 = asfloat(genomes.Load(152+_e19*224));
        local_239 = (_e22 <= 0.4);
    } else {
        local_239 = false;
    }
    bool _e26 = local_239;
    return _e26;
}

float3 restoring(float3 j_5)
{
    float m_9 = (0.5 * (j_5.x + j_5.z));
    float q_7 = sqrt((((0.25 * (j_5.x - j_5.z)) * (j_5.x - j_5.z)) + (j_5.y * j_5.y)));
    if ((q_7 < 1e-9)) {
        return float3(min(m_9, 0.0), 0.0, min(m_9, 0.0));
    }
    float l1_ = min((m_9 + q_7), 0.0);
    float l2_ = min((m_9 - q_7), 0.0);
    float th = (0.5 * atan2((2.0 * j_5.y), (j_5.x - j_5.z)));
    float c_7 = cos(th);
    float sn = sin(th);
    return float3((((l1_ * c_7) * c_7) + ((l2_ * sn) * sn)), (((l1_ - l2_) * c_7) * sn), (((l1_ * sn) * sn) + ((l2_ * c_7) * c_7)));
}

void cystStep(uint i_12)
{
    Particle p_26 = (Particle)0;
    uint s_13 = (uint)0;
    bool local_240 = (bool)0;
    bool local_241 = (bool)0;
    bool local_242 = (bool)0;
    bool local_243 = (bool)0;

    Particle _e3 = ConstructParticle(asfloat(sortedFull.Load2(i_12*40+0)), asfloat(sortedFull.Load2(i_12*40+8)), asuint(sortedFull.Load(i_12*40+16)), asfloat(sortedFull.Load(i_12*40+20)), asfloat(sortedFull.Load(i_12*40+24)), asuint(sortedFull.Load(i_12*40+28)), asuint(sortedFull.Load(i_12*40+32)), asuint(sortedFull.Load(i_12*40+36)));
    p_26 = _e3;
    uint _e7 = p_26.kind;
    Genome g_16 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(_e7*224+0+0)), asuint(genomes.Load4(_e7*224+0+16)), asuint(genomes.Load4(_e7*224+0+32))), asuint(genomes.Load4(_e7*224+48)), asfloat(genomes.Load(_e7*224+64)), asfloat(genomes.Load(_e7*224+68)), asfloat(genomes.Load(_e7*224+72)), asfloat(genomes.Load(_e7*224+76)), asfloat(genomes.Load(_e7*224+80)), asfloat(genomes.Load(_e7*224+84)), asfloat(genomes.Load(_e7*224+88)), asfloat(genomes.Load(_e7*224+92)), asfloat(genomes.Load(_e7*224+96)), asfloat(genomes.Load(_e7*224+100)), asfloat(genomes.Load(_e7*224+104)), asfloat(genomes.Load(_e7*224+108)), asfloat(genomes.Load(_e7*224+112)), asfloat(genomes.Load(_e7*224+116)), asfloat(genomes.Load(_e7*224+120)), asfloat(genomes.Load(_e7*224+124)), asfloat(genomes.Load(_e7*224+128)), asfloat(genomes.Load(_e7*224+132)), asfloat(genomes.Load(_e7*224+136)), asfloat(genomes.Load(_e7*224+140)), asfloat(genomes.Load(_e7*224+144)), asfloat(genomes.Load(_e7*224+148)), asfloat(genomes.Load(_e7*224+152)), asuint(genomes.Load(_e7*224+156)), asuint(genomes.Load(_e7*224+160)), asuint(genomes.Load(_e7*224+164)), asfloat(genomes.Load(_e7*224+168)), asuint(genomes.Load(_e7*224+172)), asfloat(genomes.Load(_e7*224+176)), asfloat(genomes.Load(_e7*224+180)), asfloat(genomes.Load(_e7*224+184)), asfloat(genomes.Load(_e7*224+188)), asfloat(genomes.Load4(_e7*224+192)), asfloat(genomes.Load4(_e7*224+208)));
    uint _e11 = p_26.id;
    uint _e14 = sim.frame;
    uint _e19 = sim.seed;
    const uint _e21 = pcg(((_e14 * 2654435761u) + _e19));
    const uint _e23 = pcg((_e11 ^ _e21));
    s_13 = _e23;
    float _e26 = p_26.energy;
    float _e29 = sim.dt;
    p_26.energy = (_e26 - (0.002 * _e29));
    float _e34 = p_26.age;
    float _e37 = sim.dt;
    p_26.age = (_e34 + _e37);
    float2 _e40 = p_26.vel;
    float _e43 = sim.dt;
    p_26.vel = (_e40 * pow(0.5, (_e43 / 0.15)));
    float2 _e50 = p_26.pos;
    const float2 _e51 = openFlow(_e50);
    float2 _e53 = p_26.pos;
    const float3 _e54 = pondWith(_e53, _e51);
    bool dry = (_e54.x < 0.0);
    if (dry) {
        p_26.vel = (0.0).xx;
    }
    float2 _e62 = p_26.pos;
    float2 _e64 = p_26.vel;
    const float2 _e65 = flowWith(_e51, _e54);
    float _e71 = sim.dt;
    float2 moved = (_e62 + ((_e64 + (_e65 * g_16.advect)) * _e71));
    float2 _e75 = p_26.pos;
    const bool _e76 = inIce(_e75);
    if (_e76) {
        p_26.vel = (0.0).xx;
    } else {
        const float2 _e81 = handPush(moved);
        const float2 _e83 = wrapPos((moved + _e81));
        p_26.pos = _e83;
    }
    const uint _e85 = ledgerGuild(g_16);
    const uint _e86 = cystSlot(_e85);
    uint _e89; ledger.InterlockedAdd(_e86*4, 1u, _e89);
    float _e91 = p_26.energy;
    if ((_e91 <= 0.0)) {
        uint _e95 = p_26.kind;
        splCause(_e95, (dry ? 5u : 1u));
        float2 _e104 = p_26.pos;
        const bool _e105 = inIce(_e104);
        if (!(_e105)) {
            if (dry) {
                float _e114 = sim.pond.x;
                local_241 = (_e114 >= 1.0);
            } else {
                local_241 = false;
            }
            bool _e118 = local_241;
            local_240 = _e118;
        } else {
            local_240 = true;
        }
        bool _e120 = local_240;
        uint _e123 = p_26.kind;
        uint _e125 = p_26.id;
        float2 _e127 = p_26.pos;
        noteSelf((_e120 ? EV_FROZE : (dry ? EV_DRIED : EV_STARVED)), _e123, _e125, _e127);
        p_26.kind = HUSK;
        p_26.energy = (1.3 * g_16.size);
        p_26.age = 0.0;
        uint _e138 = p_26.info;
        p_26.info = (((_e138 & 4294934464u) | 1u) | ((g_16.photo > 0.4) ? LITTER : 0u));
        uint _e153; ledger.InterlockedAdd(20, 1u, _e153);
        const uint _e157 = ledgerGuild(g_16);
        uint _e164; ledger.InterlockedAdd(((META_DEATH + (4u * _e157)) + 1u)*4, 1u, _e164);
    } else {
        float _e166 = p_26.age;
        if ((_e166 > 0.0)) {
            local_242 = !(dry);
        } else {
            local_242 = false;
        }
        bool _e173 = local_242;
        if (_e173) {
            const float _e176 = rnd(s_13);
            float _e180 = sim.pond.y;
            float _e189 = sim.dt;
            local_243 = (_e176 < ((0.022 * (1.0 + (12.0 * _e180))) * _e189));
        } else {
            local_243 = false;
        }
        bool _e193 = local_243;
        if (_e193) {
            uint _e196 = p_26.info;
            p_26.info = ((_e196 & 4294967280u) | WOKE);
            p_26.age = 0.0;
            uint _e204 = p_26.kind;
            splCause(_e204, 7u);
            uint _e208 = p_26.kind;
            uint _e210 = p_26.id;
            float2 _e212 = p_26.pos;
            noteSelf(EV_WOKE, _e208, _e210, _e212);
        }
    }
    intent.Store4(i_12*16, asuint(uint4(0u, 0u, 4294967295u, 4294967295u)));
    Particle _e222 = p_26;
    {
        Particle _value2 = _e222;
        parts.Store2(i_12*40+0, asuint(_value2.pos));
        parts.Store2(i_12*40+8, asuint(_value2.vel));
        parts.Store(i_12*40+16, asuint(_value2.kind));
        parts.Store(i_12*40+20, asuint(_value2.energy));
        parts.Store(i_12*40+24, asuint(_value2.age));
        parts.Store(i_12*40+28, asuint(_value2.id));
        parts.Store(i_12*40+32, asuint(_value2.col));
        parts.Store(i_12*40+36, asuint(_value2.info));
    }
    return;
}

void handOver(uint i_13, float2 v0_, float2 push0_, float swim, float2 will_1, bool willOn, float2 flow_1, float3 pond, float shore, bool stranded)
{
    uint k_27 = 0u;

    float2 push_1 = (push0_ + (((dot(v0_, v0_) < 1e-6) ? (0.0).xx : normalize(v0_)) * swim));
    uint _e23 = sim.hand.ids.z;
    float _e29 = sim.dt;
    uint _e33 = sim.ticks;
    float wg = (willOn ? clamp((((45.0 * asfloat(_e23)) * _e29) / float(_e33)), 0.0, 1.0) : 0.0);
    float2 film = (stranded ? ((-(pond.yz) / (max(length(pond.yz), 0.0001)).xx) * (2.5 * (1.0 - smoothstep(0.0, 1.2, -(shore))))) : (0.0).xx);
    const uint _e61 = subAt(i_13);
    uint4 w_10 = asuint(float4(push_1, flow_1));
    uint4 w2_ = asuint(float4(film, (will_1 * wg)));
    uint2 loop_bound_23 = uint2(4294967295u, 4294967295u);
    bool loop_init_21 = true;
    while(true) {
        if (all(loop_bound_23 == uint2(0u, 0u))) { break; }
        loop_bound_23 -= uint2(loop_bound_23.y == 0u, 1u);
        if (!loop_init_21) {
            uint _e87 = k_27;
            k_27 = (_e87 + 1u);
        }
        loop_init_21 = false;
        uint _e69 = k_27;
        if ((_e69 < 4u)) {
        } else {
            break;
        }
        {
            uint _e73 = k_27;
            uint _e76 = k_27;
            bondsNow.Store((_e61 + _e73)*4, asuint(w_10[min(uint(_e76), 3u)]));
            uint _e81 = k_27;
            uint _e84 = k_27;
            bondsNow.Store(((_e61 + 4u) + _e81)*4, asuint(w2_[min(uint(_e84), 3u)]));
        }
    }
    bondsNow.Store((_e61 + 8u)*4, asuint(asuint((1.0 - wg))));
    bondsNow.Store((_e61 + 9u)*4, asuint((stranded ? 1u : 0u)));
    const uint _e104 = subMark(i_13);
    uint _e108 = sim.frame;
    bondsNow.Store(_e104*4, asuint((_e108 + 1u)));
    return;
}

[numthreads(128, 1, 1)]
void lifeMain(uint3 gid : SV_DispatchThreadID)
{
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    float2 dn1_ = (0.0).xx;
    float2 dn2_ = (0.0).xx;
    float2 force = (0.0).xx;
    bool local_3 = (bool)0;
    float3 jF = (0.0).xxx;
    float3 jS = (0.0).xxx;
    float2 vN = (0.0).xx;
    float wN = 0.0;
    float wN2_ = 0.0;
    float3 csum = (0.0).xxx;
    float wsum = 0.0;
    float2 kinVel = (0.0).xx;
    float kinN = 0.0;
    float crowd = 0.0;
    float crowdP = 0.0;
    float nutr = 0.0;
    float d1_ = 1000000000.0;
    float d2_ = 1000000000.0;
    uint n1_ = NONE;
    uint n2_ = NONE;
    uint torn = 0u;
    bool rend = false;
    bool pierced = false;
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;
    bool local_7 = (bool)0;
    bool local_8 = (bool)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;
    bool local_14 = (bool)0;
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;
    uint food = NONE;
    float foodScore = -1000000000.0;
    uint4 fc = (4294967295u).xxxx;
    float4 fsc = (-1000000000.0).xxxx;
    uint silt = NONE;
    float siltD = 1000000000.0;
    uint silt2_ = NONE;
    float siltD2_ = 1000000000.0;
    float2 stoneF = (0.0).xx;
    float stoneN = 0.0;
    float plantN = 0.0;
    float animN = 0.0;
    float pack = 0.0;
    float overlap = 0.0;
    float deepOther = 0.0;
    float tear = 0.0;
    float nIn = 0.0;
    float2 preyNear = (0.0).xx;
    uint s = (uint)0;
    uint budTurn = 3u;
    float2 budAt = (0.0).xx;
    bool budBlocked = false;
    bool hasKid = false;
    bool tailNear = false;
    bool threat = false;
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;
    float2 bondF = (0.0).xx;
    bool local_22 = (bool)0;
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;
    float3 jB = (0.0).xxx;
    float2 vB = (0.0).xx;
    float nB = 0.0;
    bool local_29 = (bool)0;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;
    bool local_32 = (bool)0;
    float2 backV = (0.0).xx;
    float backW = 0.0;
    float backE = 0.0;
    uint k = 0u;
    float2 e = (float2)0;
    bool local_33 = (bool)0;
    float2 bendF = (0.0).xx;
    bool local_34 = (bool)0;
    bool local_35 = (bool)0;
    bool local_36 = (bool)0;
    float2 taxis = (0.0).xx;
    bool local_37 = (bool)0;
    bool local_38 = (bool)0;
    float2 will = (0.0).xx;
    bool local_39 = (bool)0;
    bool local_40 = (bool)0;
    bool on = (bool)0;
    uint b = 0u;
    bool local_41 = (bool)0;
    uint j = (uint)0;
    bool local_42 = (bool)0;
    bool local_43 = (bool)0;
    bool local_44 = (bool)0;
    bool local_45 = (bool)0;
    bool local_46 = (bool)0;
    bool local_47 = (bool)0;
    bool local_48 = (bool)0;
    float2 stiff = (0.0).xx;
    float2 aB = (0.0).xx;
    float3 dB = (0.0).xxx;
    bool local_49 = (bool)0;
    float2 across = (0.0).xx;
    float frX = (float)0;
    float2 beatDv = (0.0).xx;
    bool local_50 = (bool)0;
    float2 vB1_ = (0.0).xx;
    float2 vB2_ = (0.0).xx;
    float nP = (float)0;
    float2 vP = (float2)0;
    float shareE = 0.0;
    float2 vel = (float2)0;
    float2 pos = (float2)0;
    float2 vT = (float2)0;
    uint k_1 = 0u;
    bool local_51 = (bool)0;
    bool local_52 = (bool)0;
    float2 dir = (float2)0;
    float3 col = (float3)0;
    float gut = (float)0;
    bool local_53 = (bool)0;
    bool local_54 = (bool)0;
    float E = (float)0;
    bool local_55 = (bool)0;
    bool local_56 = (bool)0;
    float age = (float)0;
    uint act = 0u;
    uint ck = 0u;
    uint cr = 0u;
    float ce = 0.0;
    uint info = (uint)0;
    bool local_57 = (bool)0;
    bool local_58 = (bool)0;
    bool local_59 = (bool)0;
    bool local_60 = (bool)0;
    bool local_61 = (bool)0;
    bool local_62 = (bool)0;
    bool local_63 = (bool)0;
    bool local_64 = (bool)0;
    bool local_65 = (bool)0;
    bool local_66 = (bool)0;
    bool local_67 = (bool)0;
    bool local_68 = (bool)0;
    bool local_69 = (bool)0;
    bool local_70 = (bool)0;
    bool local_71 = (bool)0;
    bool local_72 = (bool)0;
    bool local_73 = (bool)0;
    bool local_74 = (bool)0;
    float gain = 0.0;
    uint next = 0u;
    bool born = false;
    uint k_2 = 1u;
    bool local_75 = (bool)0;
    bool local_76 = (bool)0;
    bool local_77 = (bool)0;
    bool local_78 = (bool)0;
    bool local_79 = (bool)0;
    bool local_80 = (bool)0;
    bool local_81 = (bool)0;
    bool local_82 = (bool)0;
    bool local_83 = (bool)0;
    bool local_84 = (bool)0;
    bool won = (bool)0;
    bool local_85 = (bool)0;
    bool local_86 = (bool)0;
    bool local_87 = (bool)0;
    bool local_88 = (bool)0;
    bool local_89 = (bool)0;
    bool local_90 = (bool)0;
    bool local_91 = (bool)0;
    bool local_92 = (bool)0;
    bool local_93 = (bool)0;
    bool local_94 = (bool)0;
    bool got = (bool)0;
    bool local_95 = (bool)0;
    float gain_1 = (float)0;
    uint slot = (uint)0;
    bool local_96 = (bool)0;
    bool local_97 = (bool)0;
    bool local_98 = (bool)0;
    bool local_99 = (bool)0;
    bool local_100 = (bool)0;
    bool local_101 = (bool)0;
    bool local_102 = (bool)0;
    bool local_103 = (bool)0;
    bool local_104 = (bool)0;
    bool local_105 = (bool)0;
    bool local_106 = (bool)0;
    bool local_107 = (bool)0;
    uint kind = (uint)0;
    bool local_108 = (bool)0;
    bool local_109 = (bool)0;
    bool local_110 = (bool)0;
    bool local_111 = (bool)0;
    bool local_112 = (bool)0;
    bool local_113 = (bool)0;
    uint childGen = (uint)0;
    bool local_114 = (bool)0;
    bool local_115 = (bool)0;
    bool local_116 = (bool)0;
    bool local_117 = (bool)0;
    bool local_118 = (bool)0;
    bool local_119 = (bool)0;
    bool local_120 = (bool)0;
    bool local_121 = (bool)0;
    uint next_1 = (uint)0;
    bool local_122 = (bool)0;
    bool local_123 = (bool)0;
    bool lead = (bool)0;
    bool local_124 = (bool)0;
    bool local_125 = (bool)0;
    bool local_126 = (bool)0;
    bool local_127 = (bool)0;
    uint k_3 = 0u;
    bool local_128 = (bool)0;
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

    uint i_17 = asuint(livingList.Load(gid.x*4));
    if ((i_17 == NONE)) {
        return;
    }
    uint _e10 = asuint(sortedFull.Load(36+i_17*40));
    if (((_e10 & 15u) == CYST)) {
        cystStep(i_17);
        return;
    }
    Particle p_27 = ConstructParticle(asfloat(sortedFull.Load2(i_17*40+0)), asfloat(sortedFull.Load2(i_17*40+8)), asuint(sortedFull.Load(i_17*40+16)), asfloat(sortedFull.Load(i_17*40+20)), asfloat(sortedFull.Load(i_17*40+24)), asuint(sortedFull.Load(i_17*40+28)), asuint(sortedFull.Load(i_17*40+32)), asuint(sortedFull.Load(i_17*40+36)));
    const uint _e22 = roleOf(p_27.info);
    uint4 sg_1 = asuint(genomes.Load4(_e22*16+0+p_27.kind*224));
    const float _e28 = sdot(sg_1.x, sg_1.x);
    const float _e31 = sdot(sg_1.y, sg_1.y);
    float myNorm = (_e28 + _e31);
    float2 world_3 = sim.world;
    float2 invWorld = ((1.0).xx / world_3);
    uint _e42 = sim.grid.x;
    int gw_3 = int(_e42);
    uint _e47 = sim.grid.y;
    int gh_2 = int(_e47);
    int2 cc = clamp(naga_f2i32(floor(p_27.pos)), (int(0)).xx, int2(asint(asuint(gw_3) - asuint(int(1))), asint(asuint(gh_2) - asuint(int(1)))));
    float R_2 = asfloat(genomes.Load(64+p_27.kind*224));
    float R2_ = (R_2 * R_2);
    float invR = (1.0 / R_2);
    float beta = asfloat(genomes.Load(68+p_27.kind*224));
    float invBeta = (1.0 / beta);
    float invOM = (1.0 / (1.0 - beta));
    float _e74 = asfloat(genomes.Load(152+p_27.kind*224));
    float _e78 = asfloat(genomes.Load(152+p_27.kind*224));
    float eatEff_1 = ((1.0 - _e74) * (1.0 - _e78));
    float _e83 = asfloat(genomes.Load(176+p_27.kind*224));
    if ((_e83 > 0.15)) {
        if (((p_27.info & JELLY_TORN) != 0u)) {
            const uint _e96 = genOf(p_27.info);
            local_1 = (_e96 < 20u);
        } else {
            local_1 = false;
        }
        bool _e100 = local_1;
        if (_e100) {
            uint _e105 = asuint(genomes.Load(0+48+p_27.kind*224));
            local_2 = (_e105 < 2147483648u);
        } else {
            local_2 = false;
        }
        bool _e109 = local_2;
        local = !(_e109);
    } else {
        local = false;
    }
    bool bonding = local;
    if (COARSE) {
        uint _e126 = sim.ticks;
        local_3 = (_e126 > 1u);
    } else {
        local_3 = false;
    }
    bool coarse = local_3;
    uint so = (i_17 * SENSE_W);
    uint sf = asuint(sense.Load((so + 18u)*4));
    uint _e177 = asuint(sense.Load((so + 14u)*4));
    n1_ = _e177;
    uint _e182 = asuint(sense.Load((so + 15u)*4));
    n2_ = _e182;
    uint _e183 = n1_;
    if ((_e183 != NONE)) {
        uint _e187 = n1_;
        float2 _e190 = asfloat(sortedFull.Load2(0+_e187*40));
        dn1_ = (_e190 - p_27.pos);
        float2 _e193 = dn1_;
        float2 _e194 = dn1_;
        dn1_ = (_e193 - (world_3 * round((_e194 * invWorld))));
        float2 _e199 = dn1_;
        d1_ = length(_e199);
    }
    uint _e201 = n2_;
    if ((_e201 != NONE)) {
        uint _e205 = n2_;
        float2 _e208 = asfloat(sortedFull.Load2(0+_e205*40));
        dn2_ = (_e208 - p_27.pos);
        float2 _e211 = dn2_;
        float2 _e212 = dn2_;
        dn2_ = (_e211 - (world_3 * round((_e212 * invWorld))));
        float2 _e217 = dn2_;
        d2_ = length(_e217);
    }
    torn = ((sf >> 7u) & 3u);
    bool keep1_ = ((sf & 1u) != 0u);
    bool keep2_ = ((sf & 2u) != 0u);
    Genome _e231 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
    const Grow _e233 = growAt(_e231, p_27.info);
    if (bonding) {
        local_4 = _e233.tree;
    } else {
        local_4 = false;
    }
    bool tree = local_4;
    if (tree) {
        Genome _e241 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
        const bool _e243 = tailCell(_e241, p_27.info);
        local_5 = _e243;
    } else {
        local_5 = false;
    }
    bool tail = local_5;
    if (bonding) {
        local_6 = !(tree);
    } else {
        local_6 = false;
    }
    bool _e250 = local_6;
    if (_e250) {
        float _e255 = asfloat(genomes.Load(0+208+p_27.kind*224));
        local_7 = (_e255 > 0.0);
    } else {
        local_7 = false;
    }
    bool tails = local_7;
    float _e261 = asfloat(genomes.Load(176+p_27.kind*224));
    float tight_1 = (tree ? 1.0 : clamp(((_e261 - 0.5) / 0.4), 0.0, 1.0));
    Genome _e271 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
    const float _e272 = thermoOf(_e271);
    const float3 _e274 = heatSample(p_27.pos);
    float Tc = (_e274.x + ((4.0 * _e272) * (1.0 + (0.5 * (float(keep1_) + float(keep2_))))));
    Genome _e287 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
    const Thermal _e288 = cellThermal(_e287, Tc);
    float _e290 = asfloat(genomes.Load(124+p_27.kind*224));
    float bodyCost = (1.3 * _e290);
    float _e294 = asfloat(genomes.Load(88+p_27.kind*224));
    float _e297 = asfloat(genomes.Load(80+p_27.kind*224));
    float _e301 = asfloat(genomes.Load(92+p_27.kind*224));
    float _e304 = asfloat(genomes.Load(88+p_27.kind*224));
    float divE = ((_e294 + bodyCost) + max(0.0, (((60.0 * _e297) / _e301) - _e304)));
    if ((p_27.energy < (divE * 1.0))) {
        local_8 = (eatEff_1 > 0.1);
    } else {
        local_8 = false;
    }
    bool _e318 = local_8;
    if (_e318) {
        local_9 = !(_e288.torpid);
    } else {
        local_9 = false;
    }
    bool hungry = local_9;
    float _e326 = asfloat(genomes.Load(104+p_27.kind*224));
    if (!((_e326 > 0.15))) {
        float _e333 = asfloat(genomes.Load(96+p_27.kind*224));
        local_10 = (_e333 > 0.15);
    } else {
        local_10 = true;
    }
    bool _e337 = local_10;
    if (_e337) {
        local_11 = hungry;
    } else {
        local_11 = false;
    }
    bool canHunt = local_11;
    if (!(hungry)) {
        if (coarse) {
            local_13 = (eatEff_1 > 0.1);
        } else {
            local_13 = false;
        }
        bool _e350 = local_13;
        if (_e350) {
            local_14 = !(_e288.torpid);
        } else {
            local_14 = false;
        }
        bool _e356 = local_14;
        local_12 = _e356;
    } else {
        local_12 = true;
    }
    bool seek = local_12;
    if (!(canHunt)) {
        if (seek) {
            float _e365 = asfloat(genomes.Load(104+p_27.kind*224));
            if (!((_e365 > 0.15))) {
                float _e372 = asfloat(genomes.Load(96+p_27.kind*224));
                local_17 = (_e372 > 0.15);
            } else {
                local_17 = true;
            }
            bool _e376 = local_17;
            local_16 = _e376;
        } else {
            local_16 = false;
        }
        bool _e378 = local_16;
        local_15 = _e378;
    } else {
        local_15 = true;
    }
    bool seekHunt = local_15;
    float _e402 = asfloat(genomes.Load(124+p_27.kind*224));
    float myR = ((0.085 * _e402) * (1.0 - (0.12 * float(_e22))));
    uint _e419 = sim.frame;
    uint _e424 = sim.seed;
    const uint _e426 = pcg(((_e419 * 747796405u) + _e424));
    const uint _e428 = pcg((p_27.id ^ _e426));
    s = _e428;
    float _e443 = asfloat(genomes.Load(124+p_27.kind*224));
    float budGap = ((0.0765 * _e443) * (2.0 - (0.24 * float(_e22))));
    budTurn = ((sf >> 5u) & 3u);
    budBlocked = ((sf & 4u) != 0u);
    tailNear = ((sf & 8u) != 0u);
    hasKid = ((sf & 16u) != 0u);
    threat = ((sf & 512u) != 0u);
    rend = ((sf & 1024u) != 0u);
    pierced = ((sf & 2048u) != 0u);
    if (DIAG) {
        const float _e484 = sGet((so + 34u));
        crowd = _e484;
        const float _e487 = sGet((so + 35u));
        overlap = _e487;
        const float _e490 = sGet((so + 36u));
        deepOther = _e490;
        const float2 _e493 = sGet2_((so + 37u));
        preyNear = _e493;
    }
    const uint _e496 = pcg((_e428 ^ 2654435769u));
    s = _e496;
    const float2 _e498 = openFlow(p_27.pos);
    const float3 _e500 = pondWith(p_27.pos, _e498);
    const float2 _e501 = flowWith(_e498, _e500);
    if (tails) {
        uint _e504 = budTurn;
        local_18 = (_e504 == 0u);
    } else {
        local_18 = false;
    }
    bool _e508 = local_18;
    if (_e508) {
        bool _e511 = budBlocked;
        local_19 = !(_e511);
    } else {
        local_19 = false;
    }
    bool _e514 = local_19;
    if (_e514) {
        bool _e517 = tailNear;
        local_20 = !(_e517);
    } else {
        local_20 = false;
    }
    bool _e520 = local_20;
    if (_e520) {
        const float _e523 = rnd(s);
        float _e526 = asfloat(genomes.Load(0+208+p_27.kind*224));
        local_21 = (_e523 < (_e526 * 1.0));
    } else {
        local_21 = false;
    }
    bool sprout = local_21;
    float _e533 = asfloat(genomes.Load(152+p_27.kind*224));
    float heavy = (1.0 - (0.7 * _e533));
    const uint _e542 = backN(i_17);
    uint nBack_1 = (bonding ? _e542 : 0u);
    uint _e544 = n1_;
    float _e546 = asfloat(genomes.Load(124+p_27.kind*224));
    const float _e547 = restTo(_e544, _e546, _e22, tight_1);
    uint _e548 = n2_;
    float _e550 = asfloat(genomes.Load(124+p_27.kind*224));
    const float _e551 = restTo(_e548, _e550, _e22, tight_1);
    uint _e552 = n1_;
    if ((_e552 != NONE)) {
        uint _e557 = n1_;
        const bool _e558 = holdsBack(_e557, i_17);
        local_22 = _e558;
    } else {
        local_22 = false;
    }
    bool _e560 = local_22;
    float m1_ = float(_e560);
    uint _e562 = n2_;
    if ((_e562 != NONE)) {
        uint _e567 = n2_;
        const bool _e568 = holdsBack(_e567, i_17);
        local_23 = _e568;
    } else {
        local_23 = false;
    }
    bool _e570 = local_23;
    float m2_ = float(_e570);
    uint _e572 = n1_;
    if ((_e572 != NONE)) {
        float2 _e575 = bondF;
        float2 _e576 = dn1_;
        float _e577 = d1_;
        float _e579 = d1_;
        bondF = (_e575 + ((_e576 * ((_e577 - _e547) / max(_e579, 0.0001))) * m1_));
    }
    uint _e586 = n2_;
    if ((_e586 != NONE)) {
        float2 _e589 = bondF;
        float2 _e590 = dn2_;
        float _e591 = d2_;
        float _e593 = d2_;
        bondF = (_e589 + ((_e590 * ((_e591 - _e551) / max(_e593, 0.0001))) * m2_));
    }
    if (tree) {
        local_24 = (_e233.beat.x > 0.0);
    } else {
        local_24 = false;
    }
    bool beating = local_24;
    if (coarse) {
        local_25 = beating;
    } else {
        local_25 = false;
    }
    bool sub = local_25;
    if (coarse) {
        local_26 = bonding;
    } else {
        local_26 = false;
    }
    bool _e615 = local_26;
    if (_e615) {
        local_27 = !(sub);
    } else {
        local_27 = false;
    }
    bool holdB = local_27;
    if (holdB) {
        local_28 = tree;
    } else {
        local_28 = false;
    }
    bool _e624 = local_28;
    float bendT_1 = (_e624 ? 1.0 : 0.0);
    if (holdB) {
        uint _e638 = n1_;
        local_29 = (_e638 != NONE);
    } else {
        local_29 = false;
    }
    bool _e642 = local_29;
    if (_e642) {
        local_30 = (m1_ > 0.0);
    } else {
        local_30 = false;
    }
    bool _e648 = local_30;
    if (_e648) {
        float3 _e649 = jB;
        float2 _e650 = dn1_;
        float _e651 = d1_;
        const float3 _e652 = bondStiff(_e650, _e651, _e547, bendT_1);
        jB = (_e649 + _e652);
        float2 _e654 = vB;
        uint _e656 = n1_;
        float2 _e659 = asfloat(sortedFull.Load2(8+_e656*40));
        vB = (_e654 + _e659);
        float _e661 = nB;
        nB = (_e661 + 1.0);
    }
    if (holdB) {
        uint _e666 = n2_;
        local_31 = (_e666 != NONE);
    } else {
        local_31 = false;
    }
    bool _e670 = local_31;
    if (_e670) {
        local_32 = (m2_ > 0.0);
    } else {
        local_32 = false;
    }
    bool _e676 = local_32;
    if (_e676) {
        float3 _e677 = jB;
        float2 _e678 = dn2_;
        float _e679 = d2_;
        const float3 _e680 = bondStiff(_e678, _e679, _e551, bendT_1);
        jB = (_e677 + _e680);
        float2 _e682 = vB;
        uint _e684 = n2_;
        float2 _e687 = asfloat(sortedFull.Load2(8+_e684*40));
        vB = (_e682 + _e687);
        float _e689 = nB;
        nB = (_e689 + 1.0);
    }
    uint2 loop_bound_24 = uint2(4294967295u, 4294967295u);
    bool loop_init_22 = true;
    while(true) {
        if (all(loop_bound_24 == uint2(0u, 0u))) { break; }
        loop_bound_24 -= uint2(loop_bound_24.y == 0u, 1u);
        if (!loop_init_22) {
            uint _e786 = k;
            k = (_e786 + 1u);
        }
        loop_init_22 = false;
        uint _e701 = k;
        if ((_e701 < nBack_1)) {
        } else {
            break;
        }
        {
            uint _e703 = k;
            uint _e704 = n1_;
            uint _e705 = n2_;
            const uint _e706 = backAt(i_17, _e703, p_27, _e704, _e705);
            if ((_e706 == NONE)) {
                continue;
            }
            Particle q_8 = ConstructParticle(asfloat(sortedFull.Load2(_e706*40+0)), asfloat(sortedFull.Load2(_e706*40+8)), asuint(sortedFull.Load(_e706*40+16)), asfloat(sortedFull.Load(_e706*40+20)), asfloat(sortedFull.Load(_e706*40+24)), asuint(sortedFull.Load(_e706*40+28)), asuint(sortedFull.Load(_e706*40+32)), asuint(sortedFull.Load(_e706*40+36)));
            e = (q_8.pos - p_27.pos);
            float2 _e716 = e;
            float2 _e717 = e;
            e = (_e716 - (world_3 * round((_e717 * invWorld))));
            float2 _e722 = e;
            float l_7 = length(_e722);
            float _e725 = asfloat(genomes.Load(124+p_27.kind*224));
            const uint _e729 = roleOf(q_8.info);
            const uint _e738 = orderOf(q_8.info);
            float r_11 = lerp(0.231, ((0.0765 * _e725) * (2.0 - (0.12 * float((_e22 + _e729))))), ((_e738 == 2u) ? 1.0 : tight_1));
            float2 _e745 = bondF;
            float2 _e746 = e;
            bondF = (_e745 + (_e746 * ((l_7 - r_11) / max(l_7, 0.0001))));
            if (holdB) {
                float3 _e753 = jB;
                float2 _e754 = e;
                const float3 _e755 = bondStiff(_e754, l_7, r_11, bendT_1);
                jB = (_e753 + _e755);
                float2 _e757 = vB;
                vB = (_e757 + q_8.vel);
                float _e760 = nB;
                nB = (_e760 + 1.0);
            }
            if (tails) {
                const uint _e766 = orderOf(q_8.info);
                local_33 = (_e766 == 2u);
            } else {
                local_33 = false;
            }
            bool _e770 = local_33;
            float w_11 = (_e770 ? 0.0 : 1.0);
            float2 _e774 = backV;
            backV = (_e774 + (q_8.vel * w_11));
            float _e778 = backW;
            backW = (_e778 + w_11);
            float _e780 = backE;
            backE = (_e780 + (q_8.energy - p_27.energy));
        }
    }
    if (tree) {
        local_34 = !(sub);
    } else {
        local_34 = false;
    }
    bool _e795 = local_34;
    if (_e795) {
        const float2 _e796 = bendOn(i_17, _e233);
        bendF = (_e796 * 2.0);
        float2 _e799 = bondF;
        float2 _e800 = bendF;
        bondF = (_e799 + _e800);
    } else {
        if (tails) {
            uint _e802 = n1_;
            uint _e803 = n2_;
            const float2 _e804 = tailBases(i_17, p_27, _e802, _e803, nBack_1);
            bendF = (_e804 * 2.0);
            float2 _e807 = bondF;
            float2 _e808 = bendF;
            bondF = (_e807 + _e808);
        }
    }
    if (tail) {
        uint _e812 = n1_;
        local_35 = (_e812 != NONE);
    } else {
        local_35 = false;
    }
    bool _e816 = local_35;
    if (_e816) {
        uint _e819 = n1_;
        const bool _e820 = treeCellAt(_e819);
        local_36 = !(_e820);
    } else {
        local_36 = false;
    }
    bool baseOn = local_36;
    float2 _e826 = dn1_;
    float _e827 = d1_;
    float _e829 = d1_;
    float2 baseB = (baseOn ? (_e826 * ((_e827 - _e547) / max(_e829, 0.0001))) : (0.0).xx);
    const float _e835 = shoreDist(_e500);
    bool stranded_1 = (_e500.x < 0.0);
    float _e840 = asfloat(genomes.Load(144+p_27.kind*224));
    float _e842 = asfloat(genomes.Load(152+p_27.kind*224));
    float swim_1 = (((_e840 * (1.0 - _e842)) * min(_e288.perf, 1.0)) * (stranded_1 ? 0.0 : 1.0));
    float _e855 = asfloat(genomes.Load(140+p_27.kind*224));
    float2 flow_2 = (_e501 * _e855);
    float _e858 = asfloat(genomes.Load(76+p_27.kind*224));
    float _e860 = asfloat(genomes.Load(140+p_27.kind*224));
    float drag = (_e858 * lerp(1.0, 0.1, smoothstep(0.35, 0.1, _e860)));
    float slope = length(_e274.yz);
    if ((swim_1 > 0.0)) {
        local_37 = (slope > 0.001);
    } else {
        local_37 = false;
    }
    bool _e880 = local_37;
    if (_e880) {
        float _e883 = asfloat(genomes.Load(184+p_27.kind*224));
        taxis = (_e274.yz * ((((float(sign((_e883 - Tc))) * min(1.0, abs(_e288.x))) * swim_1) * 0.6) / slope));
    }
    float _e898 = asfloat(genomes.Load(8+208+p_27.kind*224));
    if ((_e898 != 0.0)) {
        local_38 = !(stranded_1);
    } else {
        local_38 = false;
    }
    bool _e905 = local_38;
    if (_e905) {
        const float2 _e907 = lightSlope(p_27.pos);
        float _e910 = asfloat(genomes.Load(8+208+p_27.kind*224));
        float2 lt = (_e907 * ((_e910 * 6.0) * min(_e288.perf, 1.0)));
        float2 _e918 = taxis;
        taxis = (_e918 + lt);
    }
    uint rider = sim.hand.ids.y;
    if (true) {
        local_39 = (rider != NONE);
    } else {
        local_39 = false;
    }
    bool _e936 = local_39;
    if (_e936) {
        local_40 = !(stranded_1);
    } else {
        local_40 = false;
    }
    bool _e941 = local_40;
    if (_e941) {
        on = (p_27.id == rider);
        uint2 loop_bound_25 = uint2(4294967295u, 4294967295u);
        bool loop_init_23 = true;
        while(true) {
            if (all(loop_bound_25 == uint2(0u, 0u))) { break; }
            loop_bound_25 -= uint2(loop_bound_25.y == 0u, 1u);
            if (!loop_init_23) {
                uint _e997 = b;
                b = (_e997 + 1u);
            }
            loop_init_23 = false;
            uint _e947 = b;
            if ((_e947 < (2u + nBack_1))) {
                bool _e953 = on;
                local_41 = !(_e953);
            } else {
                local_41 = false;
            }
            bool _e956 = local_41;
            if (_e956) {
            } else {
                break;
            }
            {
                uint _e957 = n2_;
                uint _e958 = n1_;
                uint _e959 = b;
                j = ((_e959 == 0u) ? _e958 : _e957);
                uint _e964 = b;
                if ((_e964 >= 2u)) {
                    uint _e967 = b;
                    uint _e970 = n1_;
                    uint _e971 = n2_;
                    const uint _e972 = backAt(i_17, (_e967 - 2u), p_27, _e970, _e971);
                    j = _e972;
                }
                uint _e973 = j;
                if ((_e973 != NONE)) {
                    uint _e978 = j;
                    uint _e981 = sim.count;
                    local_42 = (_e978 < _e981);
                } else {
                    local_42 = false;
                }
                bool _e984 = local_42;
                if (_e984) {
                    uint _e988 = j;
                    uint _e991 = asuint(sortedFull.Load(28+_e988*40));
                    local_43 = (_e991 == rider);
                } else {
                    local_43 = false;
                }
                bool _e994 = local_43;
                if (_e994) {
                    on = true;
                }
            }
        }
        bool _e999 = on;
        if (!(_e999)) {
            uint _e1003 = n1_;
            if (!((_e1003 != NONE))) {
                uint _e1009 = n2_;
                local_45 = (_e1009 != NONE);
            } else {
                local_45 = true;
            }
            bool _e1013 = local_45;
            if (!(_e1013)) {
                local_46 = (nBack_1 > 0u);
            } else {
                local_46 = true;
            }
            bool _e1020 = local_46;
            local_44 = _e1020;
        } else {
            local_44 = false;
        }
        bool _e1022 = local_44;
        if (_e1022) {
            const bool _e1024 = ridden(p_27.id);
            on = _e1024;
        }
        bool _e1025 = on;
        if (_e1025) {
            float4 _e1029 = sim.hand.more;
            will = _e1029.zw;
            const float2 _e1033 = sGet2_((so + 2u));
            float sl_1 = length(_e1033);
            if ((sl_1 > 1e-5)) {
                const float2 _e1039 = sGet2_((so + 2u));
                float2 sn_1 = (_e1039 / (sl_1).xx);
                float2 _e1042 = will;
                float into = dot(_e1042, sn_1);
                if ((into < 0.0)) {
                    float2 _e1046 = will;
                    float _e1052 = asfloat(genomes.Load(180+p_27.kind*224));
                    will = (_e1046 - (sn_1 * ((into * smoothstep(0.0, 0.25, sl_1)) * (1.0 - _e1052))));
                }
            }
        }
    }
    if (true) {
        float2 _e1063 = will;
        local_47 = any((_e1063 != (0.0).xx));
    } else {
        local_47 = false;
    }
    bool _e1069 = local_47;
    if (_e1069) {
        uint _e1076 = sim.hand.ids.z;
        local_48 = (asfloat(_e1076) > 0.0);
    } else {
        local_48 = false;
    }
    bool willOn_1 = local_48;
    if (coarse) {
        const float2 _e1093 = sGet2_((so + 25u));
        vN = _e1093;
        const float _e1096 = sGet((so + 27u));
        wN = _e1096;
        const float _e1099 = sGet((so + 28u));
        wN2_ = _e1099;
    }
    float _e1100 = nB;
    if ((_e1100 > 0.0)) {
        float _e1104 = asfloat(genomes.Load(176+p_27.kind*224));
        float kb = (_e1104 * 60.0);
        float2 _e1107 = bondF;
        aB = (_e1107 * kb);
        float3 _e1109 = jB;
        const float3 _e1112 = restoring((-(_e1109) * kb));
        dB = -(_e1112);
        float _e1115 = asfloat(genomes.Load(72+p_27.kind*224));
        float wb = (kb / max((_e1115 * heavy), 0.001));
        float2 _e1120 = vN;
        float2 _e1121 = vB;
        vN = (_e1120 + (_e1121 * wb));
        float _e1124 = wN;
        float _e1125 = nB;
        wN = (_e1124 + (_e1125 * wb));
        float _e1128 = wN2_;
        float _e1129 = nB;
        wN2_ = (_e1128 + ((_e1129 * wb) * wb));
    }
    if (coarse) {
        float _e1135 = wN2_;
        local_49 = (_e1135 > 0.0);
    } else {
        local_49 = false;
    }
    bool _e1139 = local_49;
    if (_e1139) {
        float _e1141 = asfloat(genomes.Load(72+p_27.kind*224));
        float cf = (_e1141 * heavy);
        float _e1144 = asfloat(genomes.Load(180+p_27.kind*224));
        float cw = (5.0 * (1.0 - _e1144));
        const float2 _e1151 = sGet2_((so + 19u));
        const float _e1154 = sGet((so + 21u));
        const float3 _e1157 = restoring((float3(_e1151, _e1154) * 1.0));
        const float2 _e1161 = sGet2_((so + 22u));
        const float _e1164 = sGet((so + 24u));
        const float3 _e1167 = restoring((float3(_e1161, _e1164) * 1.0));
        float3 _e1171 = dB;
        float3 D = (-(((_e1157 * cf) + (_e1167 * cw))) + _e1171);
        const float2 _e1173 = sGet2_(so);
        const float2 _e1177 = sGet2_((so + 2u));
        float2 _e1180 = aB;
        float2 a0_ = (((_e1173 * cf) + (_e1177 * cw)) + _e1180);
        float2 _e1182 = vN;
        float _e1183 = wN;
        float2 vNear = (_e1182 / (_e1183).xx);
        float _e1186 = wN;
        float _e1187 = wN;
        float _e1189 = wN2_;
        float Mn = ((_e1186 * _e1187) / _e1189);
        float _e1193 = sim.dt;
        float frT = pow(0.5, (_e1193 / drag));
        float G = (((1.0 - frT) * drag) / 0.6931472);
        float3 kk = (D * (1.0 + (1.0 / Mn)));
        float2 rhs = (((p_27.vel - vNear) * frT) + (a0_ * (G * (1.0 + (1.0 / Mn)))));
        float _e1219 = sim.dt;
        float m00_ = (1.0 + ((G * _e1219) * kk.x));
        float _e1227 = sim.dt;
        float m01_ = ((G * _e1227) * kk.y);
        float _e1233 = sim.dt;
        float m11_ = (1.0 + ((G * _e1233) * kk.z));
        float2 vr = (float2(((m11_ * rhs.x) - (m01_ * rhs.y)), ((m00_ * rhs.y) - (m01_ * rhs.x))) / (max(((m00_ * m11_) - (m01_ * m01_)), 1e-6)).xx);
        float2 vEnd = ((((p_27.vel + (vNear * Mn)) / ((1.0 + Mn)).xx) * frT) + (vr * (Mn / (1.0 + Mn))));
        stiff = (((vEnd - (p_27.vel * frT)) / (G).xx) - a0_);
    }
    float _e1278 = sim.dt;
    uint _e1281 = sim.ticks;
    float h_3 = (_e1278 / float(_e1281));
    float fr0_1 = pow(0.5, (h_3 / drag));
    frX = fr0_1;
    if (tree) {
        const uint _e1291 = treeArm(i_17);
        if ((_e1291 != NONE)) {
            const float2 _e1294 = treeRel(i_17, _e1291);
            across = (float2(-(_e1294.y), _e1294.x) / (max(length(_e1294), 1e-6)).xx);
            frX = pow(0.5, ((h_3 * 5.0) / drag));
        }
    }
    if (beating) {
        local_50 = !(sub);
    } else {
        local_50 = false;
    }
    bool _e1316 = local_50;
    if (_e1316) {
        float _e1318 = asfloat(genomes.Load(124+p_27.kind*224));
        float2 _e1321 = across;
        float2 _e1323 = across;
        float _e1325 = frX;
        const float2 _e1330 = beatPull(i_17, _e233, _e1318, ((p_27.vel * fr0_1) - (_e1321 * (dot(p_27.vel, _e1323) * (fr0_1 - _e1325)))), fr0_1);
        beatDv = _e1330;
    }
    uint _e1337 = n1_;
    if ((_e1337 != NONE)) {
        uint _e1341 = n1_;
        float2 _e1344 = asfloat(sortedFull.Load2(8+_e1341*40));
        vB1_ = _e1344;
    }
    uint _e1345 = n2_;
    if ((_e1345 != NONE)) {
        uint _e1349 = n2_;
        float2 _e1352 = asfloat(sortedFull.Load2(8+_e1349*40));
        vB2_ = _e1352;
    }
    float _e1355 = sim.dt;
    float shareK = min(0.2, (1.0 * _e1355));
    uint _e1360 = n1_;
    uint _e1364 = n2_;
    nP = (float((_e1360 != NONE)) + float((_e1364 != NONE)));
    float2 _e1370 = vB1_;
    float2 _e1371 = vB2_;
    vP = (_e1370 + _e1371);
    uint _e1376 = n1_;
    if ((_e1376 != NONE)) {
        float _e1379 = shareE;
        uint _e1381 = n1_;
        float _e1384 = asfloat(sortedFull.Load(20+_e1381*40));
        shareE = (_e1379 + (_e1384 - p_27.energy));
    }
    uint _e1388 = n2_;
    if ((_e1388 != NONE)) {
        float _e1391 = shareE;
        uint _e1393 = n2_;
        float _e1396 = asfloat(sortedFull.Load(20+_e1393*40));
        shareE = (_e1391 + (_e1396 - p_27.energy));
    }
    float2 _e1400 = vP;
    float2 _e1401 = backV;
    vP = (_e1400 + _e1401);
    float _e1403 = nP;
    float _e1404 = backW;
    nP = (_e1403 + _e1404);
    float _e1406 = shareE;
    float _e1407 = backE;
    shareE = (_e1406 + _e1407);
    float2 _e1409 = vP;
    float _e1410 = nP;
    vP = (_e1409 / (max(_e1410, 1.0)).xx);
    float _e1415 = shareE;
    shareE = (_e1415 * shareK);
    if (tree) {
        float keep_1 = (0.5 * divE);
        float _e1421 = sim.dt;
        float rate_1 = min(0.5, (1.0 * _e1421));
        const float2 _e1426 = feedOf(i_17, _e233, keep_1, rate_1);
        shareE = -(_e1426.y);
        if (baseOn) {
            float _e1429 = shareE;
            uint _e1431 = n1_;
            float _e1434 = asfloat(sortedFull.Load(20+_e1431*40));
            shareE = (_e1429 + ((_e1434 - p_27.energy) * shareK));
        } else {
            uint _e1439 = n1_;
            if ((_e1439 != NONE)) {
                float _e1442 = shareE;
                uint _e1443 = n1_;
                const float2 _e1444 = feedOf(_e1443, _e233, keep_1, rate_1);
                shareE = (_e1442 + _e1444.x);
            }
        }
    }
    vel = p_27.vel;
    pos = p_27.pos;
    float bondK = (beating ? 3.0 : 1.0);
    float2 _e1454 = vP;
    vT = _e1454;
    if (sub) {
        const float2 _e1457 = sGet2_(so);
        float _e1459 = asfloat(genomes.Load(72+p_27.kind*224));
        float2 _e1462 = stiff;
        const float2 _e1466 = sGet2_((so + 2u));
        float _e1468 = asfloat(genomes.Load(180+p_27.kind*224));
        float2 _e1475 = taxis;
        float2 _e1477 = will;
        handOver(i_17, p_27.vel, ((((_e1457 * (_e1459 * heavy)) + _e1462) + (_e1466 * (5.0 * (1.0 - _e1468)))) + _e1475), swim_1, _e1477, willOn_1, flow_2, _e500, _e835, stranded_1);
    }
    uint2 loop_bound_26 = uint2(4294967295u, 4294967295u);
    bool loop_init_24 = true;
    while(true) {
        if (all(loop_bound_26 == uint2(0u, 0u))) { break; }
        loop_bound_26 -= uint2(loop_bound_26.y == 0u, 1u);
        if (!loop_init_24) {
            uint _e1752 = k_1;
            k_1 = (_e1752 + 1u);
        }
        loop_init_24 = false;
        uint _e1480 = k_1;
        uint _e1484 = sim.ticks;
        if ((_e1480 < (sub ? 0u : (COARSE ? _e1484 : 1u)))) {
        } else {
            break;
        }
        {
            float2 _e1490 = bondF;
            float2 _e1491 = bendF;
            float2 _e1496 = bendF;
            float2 fb = (((((_e1490 - _e1491) - baseB) * bondK) + baseB) + _e1496);
            float2 _e1498 = vel;
            float2 _e1500 = across;
            float2 _e1501 = vel;
            float2 _e1502 = across;
            float _e1504 = frX;
            const float2 _e1509 = sGet2_(so);
            float _e1511 = asfloat(genomes.Load(72+p_27.kind*224));
            float2 _e1516 = stiff;
            vel = ((((_e1498 * fr0_1) - (_e1500 * (dot(_e1501, _e1502) * (fr0_1 - _e1504)))) + (_e1509 * ((_e1511 * heavy) * h_3))) + (_e1516 * h_3));
            const float _e1521 = sGet((so + 6u));
            if ((_e1521 > 0.0)) {
                float _e1527 = asfloat(genomes.Load(148+p_27.kind*224));
                local_51 = (_e1527 > 0.0);
            } else {
                local_51 = false;
            }
            bool _e1531 = local_51;
            if (_e1531) {
                local_52 = !(tree);
            } else {
                local_52 = false;
            }
            bool _e1536 = local_52;
            if (_e1536) {
                float2 _e1537 = vel;
                const float2 _e1540 = sGet2_((so + 4u));
                const float _e1543 = sGet((so + 6u));
                float _e1547 = asfloat(genomes.Load(148+p_27.kind*224));
                vel = lerp(_e1537, (_e1540 / (_e1543).xx), clamp(((_e1547 * 3.0) * h_3), 0.0, 1.0));
            }
            float2 _e1555 = vel;
            float _e1557 = asfloat(genomes.Load(176+p_27.kind*224));
            vel = (_e1555 + (fb * ((_e1557 * 60.0) * h_3)));
            if (beating) {
                float2 _e1563 = vel;
                float2 _e1564 = beatDv;
                vel = (_e1563 + _e1564);
            } else {
                float _e1566 = nP;
                if ((_e1566 > 0.0)) {
                    float a_9 = clamp((12.0 * h_3), 0.0, 1.0);
                    if (coarse) {
                        float2 _e1574 = vT;
                        vT = (_e1574 * fr0_1);
                        float2 _e1576 = vel;
                        float2 _e1577 = vT;
                        float _e1578 = nP;
                        float _e1581 = nP;
                        float2 c_8 = ((_e1576 + (_e1577 * _e1578)) / ((1.0 + _e1581)).xx);
                        float2 _e1586 = vel;
                        float2 _e1587 = vT;
                        float _e1589 = nP;
                        float2 u_10 = ((_e1586 - _e1587) * max(0.0, (1.0 - (a_9 * (1.0 + (1.0 / _e1589))))));
                        float _e1600 = nP;
                        float _e1601 = nP;
                        vel = (c_8 + (u_10 * (_e1600 / (1.0 + _e1601))));
                        float _e1607 = nP;
                        vT = (c_8 - (u_10 / ((1.0 + _e1607)).xx));
                    } else {
                        float2 _e1613 = vel;
                        float2 _e1614 = vP;
                        vel = lerp(_e1613, (_e1614 * fr0_1), a_9);
                    }
                }
            }
            float2 _e1617 = vel;
            const float2 _e1620 = sGet2_((so + 2u));
            float _e1622 = asfloat(genomes.Load(180+p_27.kind*224));
            vel = (_e1617 + (_e1620 * ((5.0 * (1.0 - _e1622)) * h_3)));
            if ((swim_1 > 0.0)) {
                float2 _e1632 = vel;
                dir = _e1632;
                float2 _e1634 = dir;
                float2 _e1635 = dir;
                if ((dot(_e1634, _e1635) < 1e-6)) {
                    const float _e1639 = rnd(s);
                    float a_10 = (_e1639 * 6.2831855);
                    dir = float2(cos(a_10), sin(a_10));
                }
                float2 _e1645 = vel;
                float2 _e1646 = dir;
                vel = (_e1645 + ((normalize(_e1646) * swim_1) * h_3));
            }
            float2 _e1651 = vel;
            float2 _e1652 = taxis;
            vel = (_e1651 + (_e1652 * h_3));
            if (willOn_1) {
                float2 _e1655 = vel;
                float2 _e1656 = will;
                uint _e1661 = sim.hand.ids.z;
                const float2 _e1672 = sGet2_((so + 2u));
                float _e1674 = asfloat(genomes.Load(180+p_27.kind*224));
                vel = (lerp(_e1655, _e1656, clamp(((45.0 * asfloat(_e1661)) * h_3), 0.0, 1.0)) + (_e1672 * ((5.0 * (1.0 - _e1674)) * h_3)));
            }
            if (stranded_1) {
                float2 _e1682 = vel;
                vel = ((_e1682 * exp((-6.0 * h_3))) - ((_e500.yz / (max(length(_e500.yz), 0.0001)).xx) * ((2.5 * (1.0 - smoothstep(0.0, 1.2, -(_e835)))) * h_3)));
            }
            float2 _e1705 = vel;
            float sp = length(_e1705);
            float _e1709 = sim.maxSpeed;
            if ((sp > _e1709)) {
                float2 _e1711 = vel;
                float _e1714 = sim.maxSpeed;
                vel = (_e1711 * (_e1714 / sp));
            }
            float2 _e1717 = pos;
            float2 _e1718 = vel;
            pos = (_e1717 + ((_e1718 + flow_2) * h_3));
            float2 _e1722 = pos;
            float2 _e1724 = pos;
            const float2 _e1725 = suckFlow(p_27.id, _e1724, h_3);
            pos = (_e1722 + _e1725);
            float2 _e1727 = pos;
            const float2 _e1728 = handPush(_e1727);
            if (any((_e1728 != (0.0).xx))) {
                float2 _e1733 = pos;
                pos = (_e1733 + _e1728);
                float2 _e1735 = vel;
                float2 _e1737 = vel;
                vel = (_e1735 + (normalize(_e1728) * max(0.0, (1.0 - dot(_e1737, normalize(_e1728))))));
            }
            const bool _e1747 = inIce(p_27.pos);
            if (_e1747) {
                pos = p_27.pos;
                vel = (0.0).xx;
            }
        }
    }
    float2 _e1754 = pos;
    const float2 _e1755 = wrapPos(_e1754);
    pos = _e1755;
    uint _e1756 = p_27.col;
    col = (float4(_e1756 & 0xFF, _e1756 >> 8 & 0xFF, _e1756 >> 16 & 0xFF, _e1756 >> 24) / 255.0).xyz;
    uint _e1760 = p_27.col;
    gut = ((1.0 - (float4(_e1760 & 0xFF, _e1760 >> 8 & 0xFF, _e1760 >> 16 & 0xFF, _e1760 >> 24) / 255.0).w) * 0.6);
    {
        uint _e1772 = asuint(sense.Load((so + 13u)*4));
        float4 kc = (float4(_e1772 & 0xFF, _e1772 >> 8 & 0xFF, _e1772 >> 16 & 0xFF, _e1772 >> 24) / 255.0);
        if ((kc.w > 0.0)) {
            float3 _e1777 = col;
            col = lerp(_e1777, (kc.xyz / (kc.w).xxx), 0.02);
        }
    }
    float3 _e1784 = col;
    Genome _e1785 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
    const float3 _e1786 = roleColor(_e1785, _e22);
    col = lerp(_e1784, _e1786, 0.04);
    const float _e1790 = lightAt(p_27.pos);
    float _e1793 = asfloat(genomes.Load(152+p_27.kind*224));
    const float _e1802 = sGet((so + 7u));
    const float _e1810 = sGet((so + 8u));
    const float _e1813 = sGet((so + 8u));
    float _e1821 = asfloat(genomes.Load(140+p_27.kind*224));
    const float _e1837 = sGet((so + 6u));
    float photoGain = (((((((((_e288.perf * pow(_e1793, 3.0)) * _e1790) * 5.3) / (1.0 + (_e1802 * 1.4))) * (_e1810 / (_e1813 + 8.0))) * 1.4) * (1.0 + ((0.8 * (1.0 - _e1821)) * min((length(_e501) / 0.2), 2.0)))) * (0.35 + (0.65 * min((_e1837 / 3.0), 1.0)))) * (stranded_1 ? 0.0 : 1.0));
    uint _e1851 = n1_;
    uint _e1855 = n2_;
    float bonds = (float((_e1851 != NONE)) + float((_e1855 != NONE)));
    const float _e1862 = sGet((so + 6u));
    float kinCost = (1.0 + (0.06 * max(0.0, ((_e1862 - bonds) - 4.0))));
    float thrift = (1.0 - (0.075 * bonds));
    float heatMaking = (0.03 * _e272);
    uint _e1882 = sim.hand.ids.z;
    float4 _e1887 = sim.hand.more;
    float _e1898 = asfloat(genomes.Load(80+p_27.kind*224));
    float willCost = (willOn_1 ? (((asfloat(_e1882) * min((length(_e1887.zw) / 3.0), 1.0)) * 0.6) * _e1898) : 0.0);
    float _e1903 = asfloat(genomes.Load(80+p_27.kind*224));
    float _e1908 = asfloat(genomes.Load(88+p_27.kind*224));
    float _e1933 = asfloat(genomes.Load(0+192+p_27.kind*224));
    float _e1938 = asfloat(genomes.Load(4+192+p_27.kind*224));
    const float _e1941 = willOf(p_27.info);
    uint _e1945 = asuint(genomes.Load(0+48+p_27.kind*224));
    if (!((_e1945 >= 2147483648u))) {
        float _e1953 = asfloat(genomes.Load(0+208+p_27.kind*224));
        local_53 = (_e1953 > 0.0);
    } else {
        local_53 = true;
    }
    bool _e1957 = local_53;
    if (_e1957) {
        local_54 = bonding;
    } else {
        local_54 = false;
    }
    bool _e1961 = local_54;
    float upkeep = ((((((((_e1903 * kinCost) * thrift) * (0.55 + (0.45 * clamp((p_27.energy / _e1908), 0.0, 1.0)))) * (1.0 + (0.5 * _e288.stress))) * (_e288.torpid ? 0.25 : 1.0)) + heatMaking) + willCost) + ((((0.00375 * _e1933) * _e1938) * _e1941) * float(_e1961)));
    float _e1966 = shareE;
    float _e1971 = sim.dt;
    E = ((p_27.energy + _e1966) + ((photoGain - upkeep) * _e1971));
    Genome _e1975 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
    const uint _e1976 = ledgerGuild(_e1975);
    if (DIAG) {
        uint _e1980 = torn;
        local_55 = (_e1980 > 0u);
    } else {
        local_55 = false;
    }
    bool _e1984 = local_55;
    if (_e1984) {
        uint _e1986 = torn;
        diagAdd(_e1976, 24u, _e1986);
    }
    uint _e1989 = sim.frame;
    if ((((_e1989 + p_27.id) & 7u) == 0u)) {
        float _e1999 = sim.dt;
        depositHeat(p_27.pos, (((upkeep * _e1999) * 8.0) * 0.18));
    }
    uint _e2007 = sim.frame;
    if ((naga_mod((_e2007 + p_27.id), 60u) == 0u)) {
        float _e2017 = sim.dt;
        addEnergy(_e1976, 0u, ((photoGain * _e2017) * 60.0));
        float _e2025 = sim.dt;
        addEnergy(_e1976, 5u, (((upkeep - heatMaking) * _e2025) * 60.0));
        float _e2032 = sim.dt;
        addEnergy(_e1976, 7u, ((heatMaking * _e2032) * 60.0));
        if (HEAT_ON) {
            uint _e2048; ledger.InterlockedAdd((2168u + naga_f2u32(clamp((Tc / 3.0), 0.0, 15.0)))*4, 1u, _e2048);
            if (_e288.torpid) {
                uint _e2053; ledger.InterlockedAdd(8736, 1u, _e2053);
            }
            if ((_e272 > 0.2)) {
                uint _e2059; ledger.InterlockedAdd(8740, 1u, _e2059);
            }
        }
    }
    if (tree) {
        bool _e2062 = hasKid;
        local_56 = _e2062;
    } else {
        local_56 = false;
    }
    bool _e2064 = local_56;
    float ageRate = (_e2064 ? 0.25 : 1.0);
    float _e2071 = sim.dt;
    age = (p_27.age + (_e2071 * ageRate));
    info = p_27.info;
    if (DIAG) {
        uint _e2090 = sim.tick;
        uint _e2097 = sim.tick;
        uint _e2100 = sim.ticks;
        local_57 = (naga_div((_e2090 + p_27.id), 60u) != naga_div(((_e2097 - _e2100) + p_27.id), 60u));
    } else {
        local_57 = false;
    }
    bool _e2108 = local_57;
    if (_e2108) {
        diagAdd(_e1976, 0u, 1u);
        float _e2112 = crowd;
        diagAdd(_e1976, 1u, naga_f2u32((_e2112 * 16.0)));
        const float _e2119 = sGet((so + 8u));
        diagAdd(_e1976, 2u, naga_f2u32((_e2119 * 16.0)));
        const float _e2126 = sGet((so + 9u));
        diagAdd(_e1976, 3u, naga_f2u32((_e2126 * 16.0)));
        const float _e2133 = sGet((so + 6u));
        diagAdd(_e1976, 4u, naga_f2u32((_e2133 * 16.0)));
        float2 _e2138 = vel;
        diagAdd(_e1976, 5u, naga_f2u32((length(_e2138) * 1000.0)));
        diagAdd(_e1976, 6u, naga_f2u32((max(photoGain, 0.0) * 1000.0)));
        diagAdd(_e1976, 7u, naga_f2u32((_e1790 * 1000.0)));
        if (hungry) {
            diagAdd(_e1976, 8u, 1u);
            uint _e2159 = asuint(sense.Load((so + 16u)*4));
            if ((_e2159 != NONE)) {
                diagAdd(_e1976, 9u, 1u);
            }
        }
        const float2 _e2165 = sGet2_(so);
        diagAdd(_e1976, 10u, naga_f2u32((length(_e2165) * 100.0)));
        float _e2171 = E;
        float _e2173 = asfloat(genomes.Load(88+p_27.kind*224));
        diagAdd(_e1976, 11u, naga_f2u32((clamp((_e2171 / _e2173), 0.0, 4.0) * 1000.0)));
        float _e2182 = overlap;
        diagAdd(_e1976, 12u, naga_f2u32((_e2182 * 16.0)));
        float _e2187 = deepOther;
        diagAdd(_e1976, 25u, naga_f2u32((_e2187 * 16.0)));
        diagAdd(_e1976, 22u, naga_f2u32((_e288.perf * 1000.0)));
        float _e2198 = asfloat(genomes.Load(184+p_27.kind*224));
        diagAdd(_e1976, 23u, naga_f2u32((clamp(((Tc - _e2198) + 64.0), 0.0, 128.0) * 8.0)));
        if (canHunt) {
            float _e2210 = preyNear.x;
            diagAdd(_e1976, 19u, naga_f2u32((_e2210 * 16.0)));
            float _e2216 = preyNear.y;
            diagAdd(_e1976, 20u, naga_f2u32((_e2216 * 16.0)));
            diagAdd(_e1976, 21u, 1u);
        }
    }
    if (!(coarse)) {
        if (DIAG) {
            local_58 = canHunt;
        } else {
            local_58 = false;
        }
        bool _e2227 = local_58;
        if (_e2227) {
            uint _e2232 = sim.tick;
            local_59 = (naga_mod((_e2232 + p_27.id), 6u) == 0u);
        } else {
            local_59 = false;
        }
        bool _e2240 = local_59;
        if (_e2240) {
            uint _e2245 = sim.tick;
            local_60 = (naga_mod(naga_div((_e2245 + p_27.id), 6u), 4u) == 0u);
        } else {
            local_60 = false;
        }
        bool _e2255 = local_60;
        if (_e2255) {
            diagAdd(_e1976, 13u, 1u);
            uint _e2262 = asuint(sense.Load((so + 16u)*4));
            const bool _e2263 = isAnimal(_e2262);
            if (_e2263) {
                diagAdd(_e1976, 14u, 1u);
            }
        }
        float _e2266 = E;
        if ((_e2266 > divE)) {
            uint _e2274 = asuint(sense.Load((so + 17u)*4));
            local_61 = (_e2274 != NONE);
        } else {
            local_61 = false;
        }
        bool _e2278 = local_61;
        if (_e2278) {
            local_62 = !(_e288.torpid);
        } else {
            local_62 = false;
        }
        bool _e2284 = local_62;
        if (_e2284) {
            float _e2287 = age;
            float _e2289 = asfloat(genomes.Load(84+p_27.kind*224));
            float _e2293 = asfloat(genomes.Load(84+p_27.kind*224));
            float _e2297 = asfloat(genomes.Load(152+p_27.kind*224));
            if (tree) {
                float _e2305 = asfloat(genomes.Load(152+p_27.kind*224));
                if (!((_e2305 > 0.4))) {
                    float _e2313 = asfloat(genomes.Load(12+192+p_27.kind*224));
                    local_65 = (_e2313 > 0.5);
                } else {
                    local_65 = true;
                }
                bool _e2317 = local_65;
                if (!(_e2317)) {
                    local_66 = tail;
                } else {
                    local_66 = true;
                }
                bool _e2322 = local_66;
                local_64 = _e2322;
            } else {
                local_64 = false;
            }
            bool _e2324 = local_64;
            local_63 = (_e2287 > (_e2324 ? ((_e2297 > 0.4) ? (0.2 * _e2293) : 10.0) : (0.2 * _e2289)));
        } else {
            local_63 = false;
        }
        bool _e2328 = local_63;
        if (_e2328) {
            if (!(!(tree))) {
                uint _e2335 = budTurn;
                if ((_e2335 < 3u)) {
                    bool _e2340 = budBlocked;
                    local_69 = !(_e2340);
                } else {
                    local_69 = false;
                }
                bool _e2343 = local_69;
                local_68 = _e2343;
            } else {
                local_68 = true;
            }
            bool _e2345 = local_68;
            local_67 = _e2345;
        } else {
            local_67 = false;
        }
        bool _e2347 = local_67;
        if (_e2347) {
            uint _e2353 = asuint(sense.Load((so + 17u)*4));
            const bool _e2357 = claimed((META_CLAIM + _e2353), (i_17 + 1u));
            if (_e2357) {
                ck = p_27.kind;
                Genome _e2359 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
                const uint _e2360 = sampleRole(_e2359, _e22, s);
                cr = _e2360;
                const float _e2361 = rnd(s);
                float _e2363 = asfloat(genomes.Load(108+p_27.kind*224));
                if ((_e2361 < (_e2363 * 3.0))) {
                    const uint _e2367 = allocSlot(s);
                    if ((_e2367 != NONE)) {
                        mutateInto(_e2367, p_27.kind, s);
                        ck = _e2367;
                        uint _e2374; ledger.InterlockedAdd(12, 1u, _e2374);
                    }
                }
                float _e2375 = E;
                float _e2380 = asfloat(genomes.Load(92+p_27.kind*224));
                ce = (max((_e2375 - bodyCost), 0.0) * _e2380);
                float _e2382 = E;
                float _e2383 = ce;
                E = (_e2382 - (_e2383 + bodyCost));
                float _e2387 = ce;
                addEnergy(_e1976, 6u, (_e2387 + bodyCost));
                act = 2u;
            }
        } else {
            uint _e2394 = asuint(sense.Load((so + 16u)*4));
            if ((_e2394 != NONE)) {
                uint _e2401 = sim.tick;
                local_70 = (naga_mod((_e2401 + p_27.id), 6u) == 0u);
            } else {
                local_70 = false;
            }
            bool _e2409 = local_70;
            if (_e2409) {
                uint _e2417 = asuint(sense.Load((so + 16u)*4));
                uint _e2420 = asuint(sortedFull.Load(16+_e2417*40));
                uint _e2423 = sim.tick;
                const bool _e2428 = mealDue(_e2420, naga_div((_e2423 + p_27.id), 6u));
                local_71 = _e2428;
            } else {
                local_71 = false;
            }
            bool _e2430 = local_71;
            if (_e2430) {
                uint _e2436 = asuint(sense.Load((so + 16u)*4));
                uint fk_3 = asuint(sortedFull.Load(16+_e2436*40));
                uint _e2440 = info;
                Genome _e2441 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
                const float _e2444 = sGet((so + 10u));
                const float _e2447 = sGet((so + 11u));
                const float _e2450 = sGet((so + 12u));
                const float _e2453 = sGet((so + 6u));
                float _e2457 = E;
                const bool _e2461 = mealMissed(fk_3, _e2440, _e2441, eatEff_1, _e2444, _e2447, _e2450, max(0.0, (_e2453 - bonds)), sg_1, (_e2457 / (divE * 1.2)), s);
                if (!(_e2461)) {
                    uint _e2470 = asuint(sense.Load((so + 16u)*4));
                    const bool _e2474 = claimed((META_CLAIM + _e2470), (i_17 + 1u));
                    local_72 = _e2474;
                } else {
                    local_72 = false;
                }
                bool won_2 = local_72;
                if (DIAG) {
                    local_73 = canHunt;
                } else {
                    local_73 = false;
                }
                bool _e2481 = local_73;
                if (_e2481) {
                    uint _e2488 = asuint(sense.Load((so + 16u)*4));
                    const bool _e2489 = isAnimal(_e2488);
                    local_74 = _e2489;
                } else {
                    local_74 = false;
                }
                bool _e2491 = local_74;
                if (_e2491) {
                    diagAdd(_e1976, 15u, 1u);
                    diagAdd(_e1976, (_e2461 ? 16u : (won_2 ? 18u : 17u)), 1u);
                }
                if ((fk_3 >= FIRST_LIFE)) {
                    splPair(p_27.kind, fk_3, won_2);
                }
                if (won_2) {
                    uint _e2508 = asuint(sense.Load((so + 16u)*4));
                    Particle fp = ConstructParticle(asfloat(sortedFull.Load2(_e2508*40+0)), asfloat(sortedFull.Load2(_e2508*40+8)), asuint(sortedFull.Load(_e2508*40+16)), asfloat(sortedFull.Load(_e2508*40+20)), asfloat(sortedFull.Load(_e2508*40+24)), asuint(sortedFull.Load(_e2508*40+28)), asuint(sortedFull.Load(_e2508*40+32)), asuint(sortedFull.Load(_e2508*40+36)));
                    if ((fp.kind >= FIRST_LIFE)) {
                        Genome _e2517 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
                        const uint _e2518 = ledgerGuild(_e2517);
                        Genome _e2524 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(fp.kind*224+0+0)), asuint(genomes.Load4(fp.kind*224+0+16)), asuint(genomes.Load4(fp.kind*224+0+32))), asuint(genomes.Load4(fp.kind*224+48)), asfloat(genomes.Load(fp.kind*224+64)), asfloat(genomes.Load(fp.kind*224+68)), asfloat(genomes.Load(fp.kind*224+72)), asfloat(genomes.Load(fp.kind*224+76)), asfloat(genomes.Load(fp.kind*224+80)), asfloat(genomes.Load(fp.kind*224+84)), asfloat(genomes.Load(fp.kind*224+88)), asfloat(genomes.Load(fp.kind*224+92)), asfloat(genomes.Load(fp.kind*224+96)), asfloat(genomes.Load(fp.kind*224+100)), asfloat(genomes.Load(fp.kind*224+104)), asfloat(genomes.Load(fp.kind*224+108)), asfloat(genomes.Load(fp.kind*224+112)), asfloat(genomes.Load(fp.kind*224+116)), asfloat(genomes.Load(fp.kind*224+120)), asfloat(genomes.Load(fp.kind*224+124)), asfloat(genomes.Load(fp.kind*224+128)), asfloat(genomes.Load(fp.kind*224+132)), asfloat(genomes.Load(fp.kind*224+136)), asfloat(genomes.Load(fp.kind*224+140)), asfloat(genomes.Load(fp.kind*224+144)), asfloat(genomes.Load(fp.kind*224+148)), asfloat(genomes.Load(fp.kind*224+152)), asuint(genomes.Load(fp.kind*224+156)), asuint(genomes.Load(fp.kind*224+160)), asuint(genomes.Load(fp.kind*224+164)), asfloat(genomes.Load(fp.kind*224+168)), asuint(genomes.Load(fp.kind*224+172)), asfloat(genomes.Load(fp.kind*224+176)), asfloat(genomes.Load(fp.kind*224+180)), asfloat(genomes.Load(fp.kind*224+184)), asfloat(genomes.Load(fp.kind*224+188)), asfloat(genomes.Load4(fp.kind*224+192)), asfloat(genomes.Load4(fp.kind*224+208)));
                        const uint _e2525 = ledgerGuild(_e2524);
                        uint _e2529; ledger.InterlockedAdd(((2096u + (5u * _e2518)) + _e2525)*4, 1u, _e2529);
                    }
                    ck = fp.kind;
                    act = 1u;
                    if ((fp.kind == HUSK)) {
                        float _e2539 = asfloat(genomes.Load(100+p_27.kind*224));
                        const float _e2540 = spec(_e2539);
                        gain = (fp.energy * min(1.0, (((_e2540 * eatEff_1) * _e288.perf) * 1.5)));
                        uint _e2552; ledger.InterlockedAdd(40, 1u, _e2552);
                    } else {
                        float _e2557 = asfloat(genomes.Load(152+fp.kind*224));
                        if ((_e2557 > 0.4)) {
                            float _e2566 = asfloat(genomes.Load(96+p_27.kind*224));
                            float _e2570 = asfloat(genomes.Load(104+p_27.kind*224));
                            const float _e2574 = spec(((1.0 * _e2566) + (0.1 * _e2570)));
                            const float _e2577 = take(min(max(fp.energy, 0.0), 0.5), _e2574, (eatEff_1 * _e288.perf));
                            gain = _e2577;
                            float _e2578 = gut;
                            float _e2584 = gain;
                            gut = min((_e2578 + max(0.0, (min(max(fp.energy, 0.0), 0.5) - _e2584))), 0.6);
                            act = 3u;
                            uint _e2595; ledger.InterlockedAdd(44, 1u, _e2595);
                        } else {
                            float _e2600 = asfloat(genomes.Load(124+fp.kind*224));
                            float _e2606 = asfloat(genomes.Load(104+p_27.kind*224));
                            const float _e2607 = spec(_e2606);
                            float _e2620 = asfloat(genomes.Load(104+p_27.kind*224));
                            const float _e2621 = spec(_e2620);
                            const float _e2624 = take(max(fp.energy, 0.0), _e2621, (eatEff_1 * _e288.perf));
                            gain = ((((1.3 * _e2600) * 0.7) * min(1.0, (((_e2607 * eatEff_1) * _e288.perf) * 1.5))) + _e2624);
                            uint _e2629; ledger.InterlockedAdd(28, 1u, _e2629);
                            float _e2630 = gut;
                            float _e2635 = asfloat(genomes.Load(124+fp.kind*224));
                            float _e2644 = gain;
                            gut = min((_e2630 + max(0.0, ((((1.3 * _e2635) * 0.7) + max(fp.energy, 0.0)) - _e2644))), 0.6);
                        }
                    }
                    if ((fk_3 >= FIRST_LIFE)) {
                        uint _e2653 = info;
                        info = ((_e2653 & 4294901823u) | (fk_3 << 6u));
                    }
                    float _e2659 = E;
                    float _e2660 = gain;
                    E = (_e2659 + _e2660);
                    uint _e2664 = act;
                    float _e2673 = gain;
                    addEnergy(_e1976, ((fp.kind == HUSK) ? 3u : ((_e2664 == 3u) ? 2u : 4u)), _e2673);
                }
            }
        }
    } else {
        float _e2675 = shareE;
        E = (p_27.energy + _e2675);
        age = p_27.age;
        uint2 loop_bound_27 = uint2(4294967295u, 4294967295u);
        bool loop_init_25 = true;
        while(true) {
            if (all(loop_bound_27 == uint2(0u, 0u))) { break; }
            loop_bound_27 -= uint2(loop_bound_27.y == 0u, 1u);
            if (!loop_init_25) {
                uint _e3264 = k_2;
                k_2 = (_e3264 + 1u);
            }
            loop_init_25 = false;
            uint _e2684 = k_2;
            uint _e2687 = sim.ticks;
            if ((_e2684 <= _e2687)) {
            } else {
                break;
            }
            {
                float _e2689 = E;
                float _e2691 = asfloat(genomes.Load(80+p_27.kind*224));
                float _e2694 = E;
                float _e2696 = asfloat(genomes.Load(88+p_27.kind*224));
                E = (_e2689 + ((((photoGain - (((((_e2691 * kinCost) * thrift) * (0.55 + (0.45 * clamp((_e2694 / _e2696), 0.0, 1.0)))) * (1.0 + (0.5 * _e288.stress))) * (_e288.torpid ? 0.25 : 1.0))) - heatMaking) - willCost) * h_3));
                float _e2722 = age;
                age = (_e2722 + (h_3 * ageRate));
                uint _e2727 = sim.tick;
                uint _e2730 = sim.ticks;
                uint _e2732 = k_2;
                uint tk = ((_e2727 - _e2730) + _e2732);
                bool _e2734 = born;
                if (!(_e2734)) {
                    float _e2738 = E;
                    local_75 = (_e2738 > divE);
                } else {
                    local_75 = false;
                }
                bool _e2741 = local_75;
                if (_e2741) {
                    uint _e2748 = asuint(sense.Load((so + 17u)*4));
                    local_76 = (_e2748 != NONE);
                } else {
                    local_76 = false;
                }
                bool _e2752 = local_76;
                if (_e2752) {
                    local_77 = !(_e288.torpid);
                } else {
                    local_77 = false;
                }
                bool _e2758 = local_77;
                if (_e2758) {
                    float _e2761 = age;
                    float _e2763 = asfloat(genomes.Load(84+p_27.kind*224));
                    float _e2767 = asfloat(genomes.Load(84+p_27.kind*224));
                    float _e2771 = asfloat(genomes.Load(152+p_27.kind*224));
                    if (tree) {
                        float _e2779 = asfloat(genomes.Load(152+p_27.kind*224));
                        if (!((_e2779 > 0.4))) {
                            float _e2787 = asfloat(genomes.Load(12+192+p_27.kind*224));
                            local_80 = (_e2787 > 0.5);
                        } else {
                            local_80 = true;
                        }
                        bool _e2791 = local_80;
                        if (!(_e2791)) {
                            local_81 = tail;
                        } else {
                            local_81 = true;
                        }
                        bool _e2796 = local_81;
                        local_79 = _e2796;
                    } else {
                        local_79 = false;
                    }
                    bool _e2798 = local_79;
                    local_78 = (_e2761 > (_e2798 ? ((_e2771 > 0.4) ? (0.2 * _e2767) : 10.0) : (0.2 * _e2763)));
                } else {
                    local_78 = false;
                }
                bool _e2802 = local_78;
                if (_e2802) {
                    if (!(!(tree))) {
                        uint _e2809 = budTurn;
                        if ((_e2809 < 3u)) {
                            bool _e2814 = budBlocked;
                            local_84 = !(_e2814);
                        } else {
                            local_84 = false;
                        }
                        bool _e2817 = local_84;
                        local_83 = _e2817;
                    } else {
                        local_83 = true;
                    }
                    bool _e2819 = local_83;
                    local_82 = _e2819;
                } else {
                    local_82 = false;
                }
                bool _e2821 = local_82;
                if (_e2821) {
                    born = true;
                    uint _e2828 = asuint(sense.Load((so + 17u)*4));
                    const bool _e2832 = claimed((META_CLAIM + _e2828), (i_17 + 1u));
                    won = _e2832;
                    bool _e2834 = won;
                    if (!(_e2834)) {
                        uint _e2842 = asuint(sense.Load((so + 32u)*4));
                        local_85 = (_e2842 != NONE);
                    } else {
                        local_85 = false;
                    }
                    bool _e2846 = local_85;
                    if (_e2846) {
                        uint _e2852 = asuint(sense.Load((so + 32u)*4));
                        const bool _e2856 = claimed((META_CLAIM + _e2852), (i_17 + 1u));
                        won = _e2856;
                    }
                    bool _e2857 = won;
                    if (_e2857) {
                        ck = p_27.kind;
                        Genome _e2859 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
                        const uint _e2860 = sampleRole(_e2859, _e22, s);
                        cr = _e2860;
                        const float _e2861 = rnd(s);
                        float _e2863 = asfloat(genomes.Load(108+p_27.kind*224));
                        if ((_e2861 < (_e2863 * 3.0))) {
                            const uint _e2867 = allocSlot(s);
                            if ((_e2867 != NONE)) {
                                mutateInto(_e2867, p_27.kind, s);
                                ck = _e2867;
                                uint _e2874; ledger.InterlockedAdd(12, 1u, _e2874);
                            }
                        }
                        float _e2875 = E;
                        float _e2880 = asfloat(genomes.Load(92+p_27.kind*224));
                        ce = (max((_e2875 - bodyCost), 0.0) * _e2880);
                        float _e2882 = E;
                        float _e2883 = ce;
                        E = (_e2882 - (_e2883 + bodyCost));
                        float _e2887 = ce;
                        addEnergy(_e1976, 6u, (_e2887 + bodyCost));
                        act = 2u;
                        continue;
                    }
                } else {
                    if ((naga_mod((tk + p_27.id), 6u) == 0u)) {
                        uint _e2898 = next;
                        local_86 = (_e2898 < 4u);
                    } else {
                        local_86 = false;
                    }
                    bool _e2902 = local_86;
                    if (_e2902) {
                        float _e2905 = E;
                        local_87 = (_e2905 < (divE * 1.0));
                    } else {
                        local_87 = false;
                    }
                    bool _e2910 = local_87;
                    if (_e2910) {
                        local_88 = (eatEff_1 > 0.1);
                    } else {
                        local_88 = false;
                    }
                    bool _e2916 = local_88;
                    if (_e2916) {
                        local_89 = !(_e288.torpid);
                    } else {
                        local_89 = false;
                    }
                    bool _e2922 = local_89;
                    if (_e2922) {
                        uint mi = naga_div((tk + p_27.id), 6u);
                        if (DIAG) {
                            local_90 = (naga_mod(mi, 4u) == 0u);
                        } else {
                            local_90 = false;
                        }
                        bool _e2935 = local_90;
                        if (_e2935) {
                            float _e2939 = asfloat(genomes.Load(104+p_27.kind*224));
                            if (!((_e2939 > 0.15))) {
                                float _e2946 = asfloat(genomes.Load(96+p_27.kind*224));
                                local_92 = (_e2946 > 0.15);
                            } else {
                                local_92 = true;
                            }
                            bool _e2950 = local_92;
                            local_91 = _e2950;
                        } else {
                            local_91 = false;
                        }
                        bool hunt = local_91;
                        if (hunt) {
                            diagAdd(_e1976, 13u, 1u);
                            uint _e2958 = next;
                            uint _e2961 = asuint(sense.Load(((so + 28u) + _e2958)*4));
                            uint _e2966 = asuint(sense.Load((so + 16u)*4));
                            uint _e2967 = next;
                            const bool _e2971 = isAnimal(((_e2967 == 0u) ? _e2966 : _e2961));
                            if (_e2971) {
                                diagAdd(_e1976, 14u, 1u);
                                diagAdd(_e1976, 15u, 1u);
                            }
                        }
                        uint2 loop_bound_28 = uint2(4294967295u, 4294967295u);
                        while(true) {
                            if (all(loop_bound_28 == uint2(0u, 0u))) { break; }
                            loop_bound_28 -= uint2(loop_bound_28.y == 0u, 1u);
                            uint _e2976 = next;
                            if ((_e2976 < 4u)) {
                            } else {
                                break;
                            }
                            {
                                uint _e2982 = next;
                                uint _e2985 = asuint(sense.Load(((so + 28u) + _e2982)*4));
                                uint _e2990 = asuint(sense.Load((so + 16u)*4));
                                uint _e2991 = next;
                                uint fd = ((_e2991 == 0u) ? _e2990 : _e2985);
                                if ((fd == NONE)) {
                                    next = 4u;
                                    break;
                                }
                                Particle fp_1 = ConstructParticle(asfloat(sortedFull.Load2(fd*40+0)), asfloat(sortedFull.Load2(fd*40+8)), asuint(sortedFull.Load(fd*40+16)), asfloat(sortedFull.Load(fd*40+20)), asfloat(sortedFull.Load(fd*40+24)), asuint(sortedFull.Load(fd*40+28)), asuint(sortedFull.Load(fd*40+32)), asuint(sortedFull.Load(fd*40+36)));
                                const bool _e3002 = mealDue(fp_1.kind, mi);
                                if (!(_e3002)) {
                                    break;
                                }
                                uint _e3005 = info;
                                Genome _e3006 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
                                const float _e3009 = sGet((so + 10u));
                                const float _e3012 = sGet((so + 11u));
                                const float _e3015 = sGet((so + 12u));
                                const float _e3018 = sGet((so + 6u));
                                float _e3022 = E;
                                const bool _e3026 = mealMissed(fp_1.kind, _e3005, _e3006, eatEff_1, _e3009, _e3012, _e3015, max(0.0, (_e3018 - bonds)), sg_1, (_e3022 / (divE * 1.2)), s);
                                if (_e3026) {
                                    if (hunt) {
                                        const bool _e3029 = isAnimal(fd);
                                        local_93 = _e3029;
                                    } else {
                                        local_93 = false;
                                    }
                                    bool _e3031 = local_93;
                                    if (_e3031) {
                                        diagAdd(_e1976, 16u, 1u);
                                    }
                                    if ((fp_1.kind >= FIRST_LIFE)) {
                                        splPair(p_27.kind, fp_1.kind, false);
                                    }
                                    break;
                                }
                                if ((fp_1.kind >= FIRST_LIFE)) {
                                    float _e3049 = asfloat(genomes.Load(152+fp_1.kind*224));
                                    local_94 = (_e3049 > 0.4);
                                } else {
                                    local_94 = false;
                                }
                                bool plant = local_94;
                                got = true;
                                if (plant) {
                                    uint _e3061; ledger.InterlockedOr((META_CLAIM + fd)*4, 3758096384u, _e3061);
                                    uint _e3067; ledger.InterlockedAdd((META_CLAIM + fd)*4, 1u, _e3067);
                                } else {
                                    uint cls = ((fp_1.kind >= FIRST_LIFE) ? 0u : 2u);
                                    const bool _e3083 = claimed((META_CLAIM + fd), ((MEAL_CLAIM | (cls << 29u)) | (i_17 + 1u)));
                                    got = _e3083;
                                }
                                if (hunt) {
                                    const bool _e3086 = isAnimal(fd);
                                    local_95 = _e3086;
                                } else {
                                    local_95 = false;
                                }
                                bool _e3088 = local_95;
                                if (_e3088) {
                                    bool _e3091 = got;
                                    diagAdd(_e1976, (_e3091 ? 18u : 17u), 1u);
                                }
                                if ((fp_1.kind >= FIRST_LIFE)) {
                                    bool _e3099 = got;
                                    splPair(p_27.kind, fp_1.kind, _e3099);
                                }
                                uint _e3101 = next;
                                next = (_e3101 + 1u);
                                bool _e3103 = got;
                                if (!(_e3103)) {
                                    continue;
                                }
                                gain_1 = 0.0;
                                slot = 4u;
                                if ((fp_1.kind == HUSK)) {
                                    float _e3114 = asfloat(genomes.Load(100+p_27.kind*224));
                                    const float _e3115 = spec(_e3114);
                                    gain_1 = (fp_1.energy * min(1.0, (((_e3115 * eatEff_1) * _e288.perf) * 1.5)));
                                    uint _e3127; ledger.InterlockedAdd(40, 1u, _e3127);
                                    slot = 3u;
                                } else {
                                    if (plant) {
                                        float _e3135 = asfloat(genomes.Load(96+p_27.kind*224));
                                        float _e3139 = asfloat(genomes.Load(104+p_27.kind*224));
                                        const float _e3143 = spec(((1.0 * _e3135) + (0.1 * _e3139)));
                                        const float _e3146 = take(min(max(fp_1.energy, 0.0), 0.5), _e3143, (eatEff_1 * _e288.perf));
                                        gain_1 = _e3146;
                                        float _e3147 = gut;
                                        float _e3153 = gain_1;
                                        gut = min((_e3147 + max(0.0, (min(max(fp_1.energy, 0.0), 0.5) - _e3153))), 0.6);
                                        uint _e3163; ledger.InterlockedAdd(44, 1u, _e3163);
                                        slot = 2u;
                                    } else {
                                        float _e3169 = asfloat(genomes.Load(124+fp_1.kind*224));
                                        float _e3175 = asfloat(genomes.Load(104+p_27.kind*224));
                                        const float _e3176 = spec(_e3175);
                                        float _e3189 = asfloat(genomes.Load(104+p_27.kind*224));
                                        const float _e3190 = spec(_e3189);
                                        const float _e3193 = take(max(fp_1.energy, 0.0), _e3190, (eatEff_1 * _e288.perf));
                                        gain_1 = ((((1.3 * _e3169) * 0.7) * min(1.0, (((_e3176 * eatEff_1) * _e288.perf) * 1.5))) + _e3193);
                                        uint _e3198; ledger.InterlockedAdd(28, 1u, _e3198);
                                        float _e3199 = gut;
                                        float _e3204 = asfloat(genomes.Load(124+fp_1.kind*224));
                                        float _e3213 = gain_1;
                                        gut = min((_e3199 + max(0.0, ((((1.3 * _e3204) * 0.7) + max(fp_1.energy, 0.0)) - _e3213))), 0.6);
                                    }
                                }
                                if ((fp_1.kind >= FIRST_LIFE)) {
                                    Genome _e3226 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
                                    const uint _e3227 = ledgerGuild(_e3226);
                                    Genome _e3233 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(fp_1.kind*224+0+0)), asuint(genomes.Load4(fp_1.kind*224+0+16)), asuint(genomes.Load4(fp_1.kind*224+0+32))), asuint(genomes.Load4(fp_1.kind*224+48)), asfloat(genomes.Load(fp_1.kind*224+64)), asfloat(genomes.Load(fp_1.kind*224+68)), asfloat(genomes.Load(fp_1.kind*224+72)), asfloat(genomes.Load(fp_1.kind*224+76)), asfloat(genomes.Load(fp_1.kind*224+80)), asfloat(genomes.Load(fp_1.kind*224+84)), asfloat(genomes.Load(fp_1.kind*224+88)), asfloat(genomes.Load(fp_1.kind*224+92)), asfloat(genomes.Load(fp_1.kind*224+96)), asfloat(genomes.Load(fp_1.kind*224+100)), asfloat(genomes.Load(fp_1.kind*224+104)), asfloat(genomes.Load(fp_1.kind*224+108)), asfloat(genomes.Load(fp_1.kind*224+112)), asfloat(genomes.Load(fp_1.kind*224+116)), asfloat(genomes.Load(fp_1.kind*224+120)), asfloat(genomes.Load(fp_1.kind*224+124)), asfloat(genomes.Load(fp_1.kind*224+128)), asfloat(genomes.Load(fp_1.kind*224+132)), asfloat(genomes.Load(fp_1.kind*224+136)), asfloat(genomes.Load(fp_1.kind*224+140)), asfloat(genomes.Load(fp_1.kind*224+144)), asfloat(genomes.Load(fp_1.kind*224+148)), asfloat(genomes.Load(fp_1.kind*224+152)), asuint(genomes.Load(fp_1.kind*224+156)), asuint(genomes.Load(fp_1.kind*224+160)), asuint(genomes.Load(fp_1.kind*224+164)), asfloat(genomes.Load(fp_1.kind*224+168)), asuint(genomes.Load(fp_1.kind*224+172)), asfloat(genomes.Load(fp_1.kind*224+176)), asfloat(genomes.Load(fp_1.kind*224+180)), asfloat(genomes.Load(fp_1.kind*224+184)), asfloat(genomes.Load(fp_1.kind*224+188)), asfloat(genomes.Load4(fp_1.kind*224+192)), asfloat(genomes.Load4(fp_1.kind*224+208)));
                                    const uint _e3234 = ledgerGuild(_e3233);
                                    uint _e3238; ledger.InterlockedAdd(((2096u + (5u * _e3227)) + _e3234)*4, 1u, _e3238);
                                    uint _e3239 = info;
                                    info = ((_e3239 & 4294901823u) | (fp_1.kind << 6u));
                                }
                                float _e3246 = E;
                                float _e3247 = gain_1;
                                E = (_e3246 + _e3247);
                                uint _e3249 = slot;
                                float _e3250 = gain_1;
                                addEnergy(_e1976, _e3249, _e3250);
                                break;
                            }
                        }
                    }
                }
                float _e3251 = E;
                if (!((_e3251 <= 0.0))) {
                    float _e3257 = age;
                    float _e3259 = asfloat(genomes.Load(84+p_27.kind*224));
                    local_96 = (_e3257 > _e3259);
                } else {
                    local_96 = true;
                }
                bool _e3262 = local_96;
                if (_e3262) {
                    break;
                }
            }
        }
    }
    uint _e3266 = act;
    if ((_e3266 == 0u)) {
        uint _e3275 = asuint(sense.Load((so + 17u)*4));
        local_97 = (_e3275 != NONE);
    } else {
        local_97 = false;
    }
    bool _e3279 = local_97;
    if (_e3279) {
        float _e3282 = gut;
        local_98 = (_e3282 >= 0.588);
    } else {
        local_98 = false;
    }
    bool _e3286 = local_98;
    if (_e3286) {
        uint _e3292 = asuint(sense.Load((so + 17u)*4));
        const bool _e3296 = claimed((META_CLAIM + _e3292), (i_17 + 1u));
        if (_e3296) {
            act = 2u;
            ck = HUSK;
            float _e3299 = gut;
            ce = _e3299;
            gut = 0.0;
        }
    }
    uint _e3301 = act;
    if ((_e3301 == 0u)) {
        float _e3306 = E;
        local_99 = (_e3306 > 0.0);
    } else {
        local_99 = false;
    }
    bool _e3310 = local_99;
    if (_e3310) {
        float _e3313 = E;
        local_100 = (_e3313 < (0.3 * divE));
    } else {
        local_100 = false;
    }
    bool _e3318 = local_100;
    if (_e3318) {
        uint _e3325 = asuint(sense.Load((so + 16u)*4));
        local_101 = (_e3325 == NONE);
    } else {
        local_101 = false;
    }
    bool _e3329 = local_101;
    if (_e3329) {
        float _e3332 = age;
        local_102 = (_e3332 > 10.0);
    } else {
        local_102 = false;
    }
    bool _e3336 = local_102;
    if (_e3336) {
        float _e3340 = asfloat(genomes.Load(152+p_27.kind*224));
        local_103 = (_e3340 <= 0.4);
    } else {
        local_103 = false;
    }
    bool _e3344 = local_103;
    if (_e3344) {
        const float _e3347 = rnd(s);
        float _e3350 = sim.dt;
        local_104 = (_e3347 < (0.2 * _e3350));
    } else {
        local_104 = false;
    }
    bool _e3355 = local_104;
    if (_e3355) {
        uint _e3356 = info;
        info = (((_e3356 & 4294901823u) & 4294967280u) | CYST);
        age = 0.0;
        splCause(p_27.kind, 6u);
        float2 _e3369 = pos;
        noteSelf(EV_CYST, p_27.kind, p_27.id, _e3369);
    }
    if (stranded_1) {
        float _e3372 = E;
        local_105 = (_e3372 > 0.0);
    } else {
        local_105 = false;
    }
    bool _e3376 = local_105;
    if (_e3376) {
        uint _e3379 = info;
        local_106 = ((_e3379 & 15u) != CYST);
    } else {
        local_106 = false;
    }
    bool _e3385 = local_106;
    if (_e3385) {
        uint _e3386 = act;
        if ((_e3386 == 0u)) {
            const float _e3391 = rnd(s);
            float _e3402 = sim.dt;
            local_107 = (_e3391 < ((0.25 * smoothstep(0.5, 1.0, (-(_e835) / 1.2))) * _e3402));
        } else {
            local_107 = false;
        }
        bool _e3406 = local_107;
        if (_e3406) {
            uint _e3407 = info;
            info = (((_e3407 & 4294901823u) & 4294967280u) | CYST);
            age = 0.0;
            act = 0u;
            splCause(p_27.kind, 6u);
            float2 _e3421 = pos;
            noteSelf(EV_CYST, p_27.kind, p_27.id, _e3421);
        } else {
            float _e3422 = E;
            float _e3425 = sim.dt;
            E = (_e3422 - (0.08 * _e3425));
        }
    }
    kind = p_27.kind;
    float _e3431 = E;
    if ((_e3431 <= 0.0)) {
        kind = HUSK;
        E = bodyCost;
        age = 0.0;
        float2 _e3436 = vel;
        vel = (_e3436 * 0.3);
        uint _e3439 = info;
        float _e3447 = asfloat(genomes.Load(152+p_27.kind*224));
        info = (((_e3439 & 4294934464u) | 1u) | ((_e3447 > 0.4) ? LITTER : 0u));
        uint _e3455; ledger.InterlockedAdd(20, 1u, _e3455);
        Genome _e3459 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
        const uint _e3460 = ledgerGuild(_e3459);
        uint _e3467; ledger.InterlockedAdd(((META_DEATH + (4u * _e3460)) + 1u)*4, 1u, _e3467);
        splCause(p_27.kind, (stranded_1 ? 5u : 1u));
        if (!(_e288.torpid)) {
            float2 _e3480 = pos;
            const bool _e3481 = inIce(_e3480);
            local_108 = _e3481;
        } else {
            local_108 = true;
        }
        bool _e3483 = local_108;
        if (!(_e3483)) {
            if (stranded_1) {
                float _e3492 = sim.pond.x;
                local_110 = (_e3492 >= 1.0);
            } else {
                local_110 = false;
            }
            bool _e3496 = local_110;
            local_109 = _e3496;
        } else {
            local_109 = true;
        }
        bool _e3498 = local_109;
        float2 _e3502 = pos;
        noteSelf((_e3498 ? EV_FROZE : (stranded_1 ? EV_DRIED : EV_STARVED)), p_27.kind, p_27.id, _e3502);
    } else {
        float _e3503 = age;
        float _e3505 = asfloat(genomes.Load(84+p_27.kind*224));
        if ((_e3503 > _e3505)) {
            kind = HUSK;
            float _e3508 = E;
            E = (bodyCost + (0.5 * _e3508));
            age = 0.0;
            float2 _e3513 = vel;
            vel = (_e3513 * 0.3);
            uint _e3516 = info;
            float _e3524 = asfloat(genomes.Load(152+p_27.kind*224));
            info = (((_e3516 & 4294934464u) | 2u) | ((_e3524 > 0.4) ? LITTER : 0u));
            uint _e3532; ledger.InterlockedAdd(24, 1u, _e3532);
            Genome _e3536 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_27.kind*224+0+0)), asuint(genomes.Load4(p_27.kind*224+0+16)), asuint(genomes.Load4(p_27.kind*224+0+32))), asuint(genomes.Load4(p_27.kind*224+48)), asfloat(genomes.Load(p_27.kind*224+64)), asfloat(genomes.Load(p_27.kind*224+68)), asfloat(genomes.Load(p_27.kind*224+72)), asfloat(genomes.Load(p_27.kind*224+76)), asfloat(genomes.Load(p_27.kind*224+80)), asfloat(genomes.Load(p_27.kind*224+84)), asfloat(genomes.Load(p_27.kind*224+88)), asfloat(genomes.Load(p_27.kind*224+92)), asfloat(genomes.Load(p_27.kind*224+96)), asfloat(genomes.Load(p_27.kind*224+100)), asfloat(genomes.Load(p_27.kind*224+104)), asfloat(genomes.Load(p_27.kind*224+108)), asfloat(genomes.Load(p_27.kind*224+112)), asfloat(genomes.Load(p_27.kind*224+116)), asfloat(genomes.Load(p_27.kind*224+120)), asfloat(genomes.Load(p_27.kind*224+124)), asfloat(genomes.Load(p_27.kind*224+128)), asfloat(genomes.Load(p_27.kind*224+132)), asfloat(genomes.Load(p_27.kind*224+136)), asfloat(genomes.Load(p_27.kind*224+140)), asfloat(genomes.Load(p_27.kind*224+144)), asfloat(genomes.Load(p_27.kind*224+148)), asfloat(genomes.Load(p_27.kind*224+152)), asuint(genomes.Load(p_27.kind*224+156)), asuint(genomes.Load(p_27.kind*224+160)), asuint(genomes.Load(p_27.kind*224+164)), asfloat(genomes.Load(p_27.kind*224+168)), asuint(genomes.Load(p_27.kind*224+172)), asfloat(genomes.Load(p_27.kind*224+176)), asfloat(genomes.Load(p_27.kind*224+180)), asfloat(genomes.Load(p_27.kind*224+184)), asfloat(genomes.Load(p_27.kind*224+188)), asfloat(genomes.Load4(p_27.kind*224+192)), asfloat(genomes.Load4(p_27.kind*224+208)));
            const uint _e3537 = ledgerGuild(_e3536);
            uint _e3544; ledger.InterlockedAdd(((META_DEATH + (4u * _e3537)) + 2u)*4, 1u, _e3544);
            splCause(p_27.kind, 2u);
            float2 _e3550 = pos;
            noteSelf(EV_OLD, p_27.kind, p_27.id, _e3550);
        } else {
            if ((_e288.x > 0.8)) {
                const float _e3556 = rnd(s);
                float _e3565 = sim.dt;
                local_111 = (_e3556 < ((0.03 * smoothstep(0.8, 1.4, _e288.x)) * _e3565));
            } else {
                local_111 = false;
            }
            bool _e3569 = local_111;
            if (_e3569) {
                kind = HUSK;
                E = bodyCost;
                age = 0.0;
                float2 _e3572 = vel;
                vel = (_e3572 * 0.3);
                uint _e3575 = info;
                float _e3583 = asfloat(genomes.Load(152+p_27.kind*224));
                info = (((_e3575 & 4294934464u) | 10u) | ((_e3583 > 0.4) ? LITTER : 0u));
                uint _e3593; ledger.InterlockedAdd((2084u + _e1976)*4, 1u, _e3593);
                splCause(p_27.kind, 4u);
                float2 _e3599 = pos;
                noteSelf(EV_SCALDED, p_27.kind, p_27.id, _e3599);
            }
        }
    }
    uint _e3600 = kind;
    if ((_e3600 == HUSK)) {
        float _e3608 = asfloat(genomes.Load(152+p_27.kind*224));
        uint _e3615; ledger.InterlockedAdd((META_ENERGY + ((_e3608 > 0.4) ? 60u : 61u))*4, 1u, _e3615);
    }
    uint _e3616 = kind;
    if ((_e3616 == HUSK)) {
        float _e3622 = asfloat(genomes.Load(180+p_27.kind*224));
        local_112 = (_e3622 > 0.0);
    } else {
        local_112 = false;
    }
    bool _e3626 = local_112;
    if (_e3626) {
        const float _e3629 = rnd(s);
        float _e3631 = asfloat(genomes.Load(180+p_27.kind*224));
        float _e3635 = asfloat(genomes.Load(140+p_27.kind*224));
        const float _e3641 = sGet((so + 10u));
        local_113 = (_e3629 < (((1.0 * _e3631) * (1.0 - _e3635)) * ((_e3641 >= 1.0) ? 1.0 : 0.12)));
    } else {
        local_113 = false;
    }
    bool _e3650 = local_113;
    if (_e3650) {
        kind = STONE;
        const float _e3652 = rnd(s);
        E = (400.0 * (0.5 + _e3652));
        vel = (0.0).xx;
        age = 0.0;
        uint _e3660 = info;
        info = ((_e3660 & 4294967280u) | CALCIFIED);
    }
    const uint _e3666 = genOf(p_27.info);
    childGen = (((_e3666 + 1u) & 255u) << 14u);
    if (tree) {
        uint _e3676 = budTurn;
        local_114 = (_e3676 < 3u);
    } else {
        local_114 = false;
    }
    bool _e3680 = local_114;
    if (_e3680) {
        uint _e3681 = childGen;
        uint _e3682 = budTurn;
        const uint _e3684 = orderOf(p_27.info);
        uint _e3687 = budTurn;
        childGen = (_e3681 | ((_e3682 | (min((_e3684 + ((_e3687 == 0u) ? 0u : 1u)), 3u) << 2u)) << 26u));
    } else {
        if (sprout) {
            childGen = 536870912u;
        } else {
            if (((p_27.info & JELLY_TORN) != 0u)) {
                uint _e3708 = ck;
                local_115 = (_e3708 == p_27.kind);
            } else {
                local_115 = false;
            }
            bool _e3712 = local_115;
            if (_e3712) {
                uint _e3713 = childGen;
                childGen = (_e3713 | 268435456u);
            }
        }
    }
    float _e3718 = asfloat(genomes.Load(0+192+p_27.kind*224));
    if ((_e3718 > 0.0)) {
        local_116 = bonding;
    } else {
        local_116 = false;
    }
    bool _e3724 = local_116;
    if (_e3724) {
        if (!(tree)) {
            local_118 = tails;
        } else {
            local_118 = true;
        }
        bool _e3731 = local_118;
        if (!(_e3731)) {
            local_119 = tail;
        } else {
            local_119 = true;
        }
        bool _e3736 = local_119;
        local_117 = _e3736;
    } else {
        local_117 = false;
    }
    bool _e3738 = local_117;
    if (_e3738) {
        uint _e3741 = kind;
        local_120 = (_e3741 == p_27.kind);
    } else {
        local_120 = false;
    }
    bool _e3745 = local_120;
    if (_e3745) {
        uint _e3748 = info;
        local_121 = ((_e3748 & 15u) != CYST);
    } else {
        local_121 = false;
    }
    bool _e3754 = local_121;
    if (_e3754) {
        float _e3755 = E;
        float fill = (_e3755 / divE);
        float afford = smoothstep(0.15, 0.3, fill);
        float need = smoothstep(1.0, 0.5, fill);
        uint _e3767 = asuint(sense.Load((so + 16u)*4));
        float _e3776 = sim.ambient;
        float _e3779 = sim.ambient;
        float _e3787 = asfloat(genomes.Load(152+p_27.kind*224));
        float drive = (((_e3787 > 0.4) ? lerp(0.25, 1.0, smoothstep(_e3776, (_e3779 + 0.3), _e1790)) : (need * ((_e3767 != NONE) ? 0.25 : 1.0))) * afford);
        uint _e3792 = info;
        next_1 = ((_e3792 >> 24u) & 15u);
        if (!(tail)) {
            if (!(!(tree))) {
                uint _e3805 = n1_;
                local_123 = (_e3805 == NONE);
            } else {
                local_123 = true;
            }
            bool _e3809 = local_123;
            local_122 = _e3809;
        } else {
            local_122 = false;
        }
        bool _e3811 = local_122;
        lead = _e3811;
        uint _e3813 = n1_;
        if ((_e3813 != NONE)) {
            uint _e3816 = next_1;
            uint _e3818 = n1_;
            uint _e3821 = asuint(sortedFull.Load(36+_e3818*40));
            next_1 = max(_e3816, ((_e3821 >> 24u) & 15u));
            bool _e3827 = lead;
            if (_e3827) {
                if (!(tree)) {
                    uint _e3835 = n1_;
                    uint _e3838 = asuint(sortedFull.Load(28+_e3835*40));
                    local_125 = (p_27.id < _e3838);
                } else {
                    local_125 = true;
                }
                bool _e3841 = local_125;
                local_124 = _e3841;
            } else {
                local_124 = false;
            }
            bool _e3843 = local_124;
            lead = _e3843;
        }
        uint _e3844 = n2_;
        if ((_e3844 != NONE)) {
            uint _e3847 = next_1;
            uint _e3849 = n2_;
            uint _e3852 = asuint(sortedFull.Load(36+_e3849*40));
            next_1 = max(_e3847, ((_e3852 >> 24u) & 15u));
            bool _e3858 = lead;
            if (_e3858) {
                if (!(tree)) {
                    uint _e3866 = n2_;
                    uint _e3869 = asuint(sortedFull.Load(28+_e3866*40));
                    local_127 = (p_27.id < _e3869);
                } else {
                    local_127 = true;
                }
                bool _e3872 = local_127;
                local_126 = _e3872;
            } else {
                local_126 = false;
            }
            bool _e3874 = local_126;
            lead = _e3874;
        }
        uint2 loop_bound_29 = uint2(4294967295u, 4294967295u);
        bool loop_init_26 = true;
        while(true) {
            if (all(loop_bound_29 == uint2(0u, 0u))) { break; }
            loop_bound_29 -= uint2(loop_bound_29.y == 0u, 1u);
            if (!loop_init_26) {
                uint _e3912 = k_3;
                k_3 = (_e3912 + 1u);
            }
            loop_init_26 = false;
            uint _e3877 = k_3;
            if ((_e3877 < nBack_1)) {
            } else {
                break;
            }
            {
                uint _e3879 = k_3;
                uint _e3880 = n1_;
                uint _e3881 = n2_;
                const uint _e3882 = backAt(i_17, _e3879, p_27, _e3880, _e3881);
                if ((_e3882 != NONE)) {
                    uint _e3885 = next_1;
                    uint _e3889 = asuint(sortedFull.Load(36+_e3882*40));
                    next_1 = max(_e3885, ((_e3889 >> 24u) & 15u));
                    bool _e3895 = lead;
                    if (_e3895) {
                        if (!(tree)) {
                            uint _e3905 = asuint(sortedFull.Load(28+_e3882*40));
                            local_129 = (p_27.id < _e3905);
                        } else {
                            local_129 = true;
                        }
                        bool _e3908 = local_129;
                        local_128 = _e3908;
                    } else {
                        local_128 = false;
                    }
                    bool _e3910 = local_128;
                    lead = _e3910;
                }
            }
        }
        const uint _e3915 = pcgHash(p_27.kind);
        float ph_4 = (float((_e3915 & 1023u)) / 1024.0);
        float _e3923 = sim.time;
        float _e3930 = sim.time;
        float _e3933 = sim.dt;
        float fade_1 = clamp((floor(((_e3923 * 1.5) + ph_4)) - floor((((_e3930 - _e3933) * 1.5) + ph_4))), 0.0, 2.0);
        uint _e3943 = next_1;
        uint _e3944 = next_1;
        next_1 = (_e3943 - min(_e3944, naga_f2u32(fade_1)));
        bool _e3948 = lead;
        if (_e3948) {
            const float _e3951 = rnd(s);
            float _e3956 = sim.dt;
            local_130 = (_e3951 < ((0.5 * drive) * _e3956));
        } else {
            local_130 = false;
        }
        bool _e3960 = local_130;
        if (_e3960) {
            uint _e3961 = next_1;
            const float _e3964 = rnd(s);
            next_1 = max(_e3961, naga_f2u32(round(((15.0 * drive) * lerp(0.4, 1.0, _e3964)))));
        }
        bool _e3972 = threat;
        if (!(_e3972)) {
            local_131 = willOn_1;
        } else {
            local_131 = true;
        }
        bool _e3977 = local_131;
        if (_e3977) {
            next_1 = 15u;
        }
        uint _e3979 = next_1;
        if (!(_e288.torpid)) {
            local_132 = stranded_1;
        } else {
            local_132 = true;
        }
        bool _e3991 = local_132;
        next_1 = (_e3991 ? 0u : min(_e3979, naga_f2u32(ceil((15.0 * afford)))));
        uint _e3993 = info;
        uint _e3996 = next_1;
        info = ((_e3993 & 4043309055u) | (_e3996 << 24u));
    }
    uint _e4002 = act;
    uint _e4003 = ck;
    uint _e4007 = cr;
    uint _e4011 = childGen;
    const float _e4015 = sGet((so + 9u));
    float _e4016 = ce;
    uint _e4017 = act;
    uint _e4022 = n1_;
    uint _e4023 = n2_;
    intent.Store4(i_17*16, asuint(uint4((((_e4002 | (_e4003 << 2u)) | (_e4007 << 12u)) | _e4011), asuint(((_e4017 == 2u) ? _e4016 : _e4015)), _e4022, _e4023)));
    if (sub) {
        uint _e4027 = kind;
        local_133 = (_e4027 != p_27.kind);
    } else {
        local_133 = false;
    }
    bool _e4031 = local_133;
    if (_e4031) {
        const uint _e4033 = subMark(i_17);
        bondsNow.Store(_e4033*4, asuint(0u));
    }
    bool _e4036 = rend;
    if (_e4036) {
        uint _e4037 = info;
        bool _e4044 = pierced;
        info = (((_e4037 & 2130771967u) | JELLY_TORN) | (_e4044 ? JELLY_PIERCED : 0u));
    } else {
        uint _e4047 = info;
        if (((_e4047 & JELLY_TORN) != 0u)) {
            uint _e4056 = asuint(genomes.Load(0+48+p_27.kind*224));
            local_134 = (_e4056 < 2147483648u);
        } else {
            local_134 = false;
        }
        bool _e4060 = local_134;
        if (_e4060) {
            float _e4065 = asfloat(genomes.Load(12+208+p_27.kind*224));
            local_135 = (_e4065 >= 0.5);
        } else {
            local_135 = false;
        }
        bool _e4069 = local_135;
        if (_e4069) {
            uint _e4070 = info;
            const uint _e4071 = genOf(_e4070);
            if (!(keep1_)) {
                local_136 = keep2_;
            } else {
                local_136 = true;
            }
            bool kin = local_136;
            const float _e4077 = tearRate(_e4071);
            float _e4080 = sim.time;
            float _e4085 = sim.time;
            float _e4088 = sim.dt;
            uint ticks = naga_f2u32(clamp((floor((_e4080 * _e4077)) - floor(((_e4085 - _e4088) * _e4077))), 0.0, 1.0));
            if ((_e4071 < 255u)) {
                if (!((_e4071 < 138u))) {
                    local_138 = kin;
                } else {
                    local_138 = true;
                }
                bool _e4107 = local_138;
                local_137 = _e4107;
            } else {
                local_137 = false;
            }
            bool _e4109 = local_137;
            if (_e4109) {
                uint _e4110 = info;
                info = (_e4110 + (ticks << 16u));
            }
            if ((_e4071 >= 158u)) {
                local_139 = kin;
            } else {
                local_139 = false;
            }
            bool _e4119 = local_139;
            if (_e4119) {
                uint _e4120 = info;
                info = (_e4120 & 1073741823u);
            }
        }
    }
    float2 _e4125 = pos;
    float2 _e4126 = vel;
    uint _e4127 = kind;
    float _e4128 = E;
    float _e4129 = age;
    float3 _e4131 = col;
    float _e4137 = gut;
    float4 _e4142 = float4(clamp(_e4131, (0.0).xxx, (1.0).xxx), (1.0 - (_e4137 / 0.6)));
    uint _e4144 = info;
    {
        Particle _value2 = ConstructParticle(_e4125, _e4126, _e4127, _e4128, _e4129, p_27.id, (uint(round(clamp(_e4142[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e4142[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e4142[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e4142[3], 0.0, 1.0) * 255.0)) << 24), _e4144);
        parts.Store2(i_17*40+0, asuint(_value2.pos));
        parts.Store2(i_17*40+8, asuint(_value2.vel));
        parts.Store(i_17*40+16, asuint(_value2.kind));
        parts.Store(i_17*40+20, asuint(_value2.energy));
        parts.Store(i_17*40+24, asuint(_value2.age));
        parts.Store(i_17*40+28, asuint(_value2.id));
        parts.Store(i_17*40+32, asuint(_value2.col));
        parts.Store(i_17*40+36, asuint(_value2.info));
    }
    return;
}
