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

struct Frond {
    float2 c;
    float2 ax;
    float L;
    float W;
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
static const uint SILT = 0u;
static const uint HUSK = 2u;
static const uint STONE = 3u;
static const uint FRAMBOID = 4u;
static const uint NONE = 4294967295u;
static const uint MAX_CELLS = 524288u;
static const uint META_SLOT = 16u;
static const uint META_ENERGY = 2128u;
static const uint SPL_WORDS = 22529u;
static const uint SPL_CAUSE = 1025u;
static const uint SPL_NC = 8u;
static const uint HAND_WORDS = 38732u;
static const uint NOTE_WORDS = 16388u;
static const uint HEAT_ACC_WORDS = 1048644u;
static const uint NOTE_MAX = 2048u;
static const uint NOTE_W = 8u;
static const uint EV_BITE = 3u;
static const uint EV_SPARK = 13u;
static const uint EV_ROT = 14u;
static const bool HEAT_ON = true;
static const bool POND = true;
static const uint FRAMBOID_COL = 4285772748u;
static const bool IDLE_HAND = false;
static const bool IDLE_DRY = false;
static const bool IDLE_RAIN = false;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer parts : register(u1);
RWByteAddressBuffer sortedFull : register(u2);
RWByteAddressBuffer intent : register(u9);
RWByteAddressBuffer genomes : register(u10);
RWByteAddressBuffer ledger : register(u11);
RWByteAddressBuffer frameCtr : register(u13);
ByteAddressBuffer stoneCells : register(t22);
RWByteAddressBuffer stoneList : register(u16);
ByteAddressBuffer thermal : register(t18);
groupshared uint stoneN;
groupshared uint stoneBase;

bool sheathOf(Genome g)
{
    bool local_7 = (bool)0;

    if ((g.photo > 0.55)) {
        local_7 = (g.tail.w >= 0.5);
    } else {
        local_7 = false;
    }
    bool _e11 = local_7;
    return _e11;
}

bool pierceOf(Genome g_1)
{
    bool local_8 = (bool)0;

    if ((g_1.photo <= 0.4)) {
        local_8 = (g_1.tail.w >= 0.5);
    } else {
        local_8 = false;
    }
    bool _e11 = local_8;
    return _e11;
}

float2 rot2_(float2 v, float a)
{
    float c_3 = cos(a);
    float s_9 = sin(a);
    return float2(((c_3 * v.x) - (s_9 * v.y)), ((s_9 * v.x) + (c_3 * v.y)));
}

float tideAt(float2 p_1, float2 world, float t, float4 w[4], float4 ph)
{
    float s_1 = 0.0;
    float n = 0.0;
    uint k = 0u;

    float2 u = ((p_1 / world) * 6.2831855);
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
            float _e17 = s_1;
            uint _e18 = k;
            uint _e21 = k;
            uint _e26 = k;
            uint _e32 = k;
            uint _e37 = k;
            s_1 = (_e17 + (w[min(uint(_e18), 3u)].w * sin(((((w[min(uint(_e21), 3u)].x * u.x) + (w[min(uint(_e26), 3u)].y * u.y)) + (w[min(uint(_e32), 3u)].z * t)) + ph[min(uint(_e37), 3u)]))));
            float _e43 = n;
            uint _e44 = k;
            n = (_e43 + w[min(uint(_e44), 3u)].w);
        }
    }
    float _e51 = s_1;
    float _e54 = n;
    return smoothstep(0.35, 1.9, ((_e51 * 2.7) / max(_e54, 0.001)));
}

float duckHash(float x)
{
    float p_2 = (float)0;

    p_2 = frac((x * 0.1031));
    float _e5 = p_2;
    float _e6 = p_2;
    p_2 = (_e5 * (_e6 + 33.33));
    float _e10 = p_2;
    float _e11 = p_2;
    float _e12 = p_2;
    p_2 = (_e10 * (_e11 + _e12));
    float _e15 = p_2;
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

Frond frondOf(float4 lf, float4 lb, int k_1)
{
    Frond f = (Frond)0;

    float2 ax = float2(cos(lb.x), sin(lb.x));
    f = ConstructFrond(lf.xy, ax, lf.z, (lf.z * lb.z));
    if ((k_1 == int(0))) {
        Frond _e17 = f;
        const Frond frond = _e17;
        return frond;
    }
    float2 node = (lf.xy - ((ax * 0.7) * lf.z));
    float fk = float(k_1);
    float side = ((k_1 == int(2)) ? -1.0 : 1.0);
    const float _e34 = duckHash((lb.y + (fk * 3.1)));
    float back = (side * ((0.5 + (0.6 * _e34)) + ((k_1 == int(3)) ? 0.5 : 0.0)));
    const float2 _e47 = rot2_(-(ax), back);
    const float _e53 = duckHash((lb.y + (fk * 5.7)));
    const float _e60 = duckHash((lb.y + 9.3));
    float L = (lf.z * ((k_1 == int(3)) ? lerp(0.25, 0.4, _e60) : lerp(0.45, 0.85, _e53)));
    f.ax = _e47;
    f.L = L;
    const float _e77 = duckHash((lb.y + (fk * 7.9)));
    f.W = ((L * lb.z) * lerp(0.9, 1.05, _e77));
    f.c = (node + ((_e47 * 0.72) * L));
    Frond _e87 = f;
    const Frond frond_1 = _e87;
    return frond_1;
}

float3 frondAt(float2 p_3, Frond f_1, float2 world_1)
{
    float2 d = (float2)0;

    d = (p_3 - f_1.c);
    float2 _e6 = d;
    float2 _e7 = d;
    d = (_e6 - (world_1 * round((_e7 / world_1))));
    float2 _e12 = d;
    float x_6 = (dot(_e12, f_1.ax) / f_1.L);
    float _e20 = d.y;
    float _e25 = d.x;
    float y_5 = (((f_1.ax.x * _e20) - (f_1.ax.y * _e25)) / f_1.L);
    float r_3 = length(float2(x_6, ((y_5 * f_1.L) / (f_1.W * (1.0 + (0.12 * clamp(x_6, -1.0, 1.0)))))));
    return float3(x_6, y_5, ((r_3 - 1.0) * f_1.W));
}

int naga_f2i32(float value) {
    return int(clamp(value, -2147483600.0, 2147483500.0));
}

float duckShade(float2 p_4, float4 lf_1, float4 lb_1, float2 world_2)
{
    float sh = 0.0;
    int k_2 = int(0);

    if ((lf_1.w <= 0.0)) {
        return 0.0;
    }
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            int _e28 = k_2;
            k_2 = asint(asuint(_e28) + asuint(int(1)));
        }
        loop_init_1 = false;
        int _e12 = k_2;
        if ((_e12 <= naga_f2i32(lb_1.w))) {
        } else {
            break;
        }
        {
            int _e16 = k_2;
            const Frond _e17 = frondOf(lf_1, lb_1, _e16);
            const float3 _e18 = frondAt(p_4, _e17, world_2);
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

float3 hsl2rgb(float h, float s_2, float l_1)
{
    float3 k_8 = naga_mod((float3(0.0, 8.0, 4.0) + ((h * 12.0)).xxx), (12.0).xxx);
    float a_2 = (s_2 * min(l_1, (1.0 - l_1)));
    return ((l_1).xxx - (a_2 * clamp(min((k_8 - (3.0).xxx), ((9.0).xxx - k_8)), (-1.0).xxx, (1.0).xxx)));
}

float3 roleColor(Genome g_2, uint r)
{
    const float3 _e18 = hsl2rgb(frac(((g_2.hue + (float(r) * g_2.roleHue)) + 1.0)), g_2.sat, (g_2.lum * (1.0 - (0.08 * float(r)))));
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

uint noteAt()
{
    return ((((NagaBufferLengthRW(ledger) - 0) / 4) - NOTE_WORDS) - HEAT_ACC_WORDS);
}

bool watched(float2 pos)
{
    float2 d_1 = (float2)0;
    bool local_9 = (bool)0;
    bool local_10 = (bool)0;

    float4 _e3 = sim.watch;
    d_1 = (pos - _e3.xy);
    float2 _e7 = d_1;
    float2 _e10 = sim.world;
    float2 _e11 = d_1;
    float2 _e14 = sim.world;
    d_1 = (_e7 - (_e10 * floor((_e11 / _e14))));
    float _e22 = sim.watch.z;
    if ((_e22 > 0.0)) {
        float _e28 = d_1.x;
        float _e32 = sim.watch.z;
        local_9 = (_e28 < _e32);
    } else {
        local_9 = false;
    }
    bool _e35 = local_9;
    if (_e35) {
        float _e39 = d_1.y;
        float _e43 = sim.watch.w;
        local_10 = (_e39 < _e43);
    } else {
        local_10 = false;
    }
    bool _e46 = local_10;
    return _e46;
}

uint pcg(uint v_1)
{
    uint s_10 = ((v_1 * 747796405u) + 2891336453u);
    uint w_1 = (((s_10 >> ((s_10 >> 28u) + 4u)) ^ s_10) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

void note(uint ev, uint kind, uint id, float2 pos_1, uint ak, uint aid, float2 apos)
{
    bool local_11 = (bool)0;
    bool local_12 = (bool)0;

    const bool _e7 = watched(pos_1);
    if (!(!(_e7))) {
        uint _e15 = sim.watchEv.x;
        local_11 = ((_e15 & (1u << (ev & 31u))) == 0u);
    } else {
        local_11 = true;
    }
    bool _e24 = local_11;
    if (_e24) {
        return;
    }
    if (((ev & 31u) == EV_BITE)) {
        uint _e33 = sim.tick;
        const uint _e37 = pcg((id ^ (_e33 * 2654435761u)));
        uint _e41 = sim.watchEv.y;
        local_12 = (_e37 > _e41);
    } else {
        local_12 = false;
    }
    bool _e44 = local_12;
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

uint heatAccAt()
{
    return (((NagaBufferLengthRW(ledger) - 0) / 4) - HEAT_ACC_WORDS);
}

float rnd(inout uint s_3)
{
    uint _e1 = s_3;
    const uint _e2 = pcg(_e1);
    s_3 = _e2;
    uint _e3 = s_3;
    return (float((_e3 >> 8u)) / 16777216.0);
}

float gauss(inout uint s_4)
{
    const float _e1 = rnd(s_4);
    const float _e2 = rnd(s_4);
    const float _e4 = rnd(s_4);
    return ((((_e1 + _e2) + _e4) - 1.5) * 2.0);
}

float4 r4_(inout uint s_5)
{
    const float _e1 = rnd(s_5);
    const float _e2 = rnd(s_5);
    const float _e3 = rnd(s_5);
    const float _e4 = rnd(s_5);
    return ((float4(_e1, _e2, _e3, _e4) * 2.0) - (1.0).xxxx);
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

uint cellOf(float2 p_5)
{
    uint2 _e3 = sim.grid;
    int2 g_5 = int2(_e3);
    int2 c_4 = clamp(naga_f2i32(floor(p_5)), (int(0)).xx, asint(asuint(g_5) - asuint((int(1)).xx)));
    uint _e18 = sim.grid.x;
    return ((uint(c_4.y) * _e18) + uint(c_4.x));
}

float2 handD(float2 p_6, float2 c)
{
    float2 d_2 = (float2)0;

    d_2 = (p_6 - c);
    float2 _e4 = d_2;
    float2 _e7 = sim.world;
    float2 _e8 = d_2;
    float2 _e11 = sim.world;
    d_2 = (_e4 - (_e7 * round((_e8 / _e11))));
    float2 _e16 = d_2;
    return _e16;
}

float disc(float2 d_3, float r_1)
{
    return (1.0 - smoothstep((0.94 * r_1), r_1, length(d_3)));
}

float needleW(float s_6)
{
    return (0.45 * pow(clamp((s_6 / 3.0), 0.0, 1.0), 0.6));
}

float lampLight(float2 p_7, float l_2)
{
    bool local_13 = (bool)0;

    float4 lp = sim.hand.lamp;
    if (true) {
        local_13 = (lp.w == 0.0);
    } else {
        local_13 = true;
    }
    bool _e15 = local_13;
    if (_e15) {
        return l_2;
    }
    const float2 _e18 = handD(p_7, lp.xy);
    const float _e20 = disc(_e18, lp.z);
    float b = (lp.w * _e20);
    return ((b > 0.0) ? (l_2 + b) : (l_2 * (1.0 + b)));
}

float2 wakeFlow(float2 p_8)
{
    bool local_14 = (bool)0;
    float2 v_2 = (0.0).xx;
    uint k_3 = 0u;

    float R = sim.hand.wake.x;
    if (true) {
        local_14 = (R <= 0.0);
    } else {
        local_14 = true;
    }
    bool _e14 = local_14;
    if (_e14) {
        return (0.0).xx;
    }
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e43 = k_3;
            k_3 = (_e43 + 1u);
        }
        loop_init_2 = false;
        uint _e22 = k_3;
        if ((_e22 < 20u)) {
        } else {
            break;
        }
        {
            uint _e28 = k_3;
            float4 e_2 = sim.hand.eddies[_e28];
            const float2 _e32 = handD(p_8, e_2.xy);
            float2 _e33 = v_2;
            v_2 = (_e33 + (e_2.zw * ((R * R) / (dot(_e32, _e32) + (R * R)))));
        }
    }
    float2 _e45 = v_2;
    return _e45;
}

float2 needlePush(float2 p_9)
{
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;

    float4 nd = sim.hand.needle;
    float L_1 = length(nd.zw);
    if ((L_1 <= 0.0)) {
        return (0.0).xx;
    }
    float2 ax_1 = (nd.zw / (L_1).xx);
    float2 pp = float2(-(ax_1.y), ax_1.x);
    const float2 _e19 = handD(p_9, nd.xy);
    float s_11 = dot(_e19, ax_1);
    if ((s_11 > L_1)) {
        return (0.0).xx;
    }
    float lat = dot(_e19, pp);
    float _e29 = sim.hand.more.y;
    if ((_e29 > 0.0)) {
        float4 _e36 = sim.hand.cut;
        const float2 _e38 = handD(nd.xy, _e36.xy);
        float was = (lat + dot(_e38, pp));
        if (((was * lat) < 0.0)) {
            float sc = ((s_11 + dot(_e38, ax_1)) - ((was / (was - lat)) * dot(_e38, ax_1)));
            if ((sc >= 0.0)) {
                local_15 = (sc <= L_1);
            } else {
                local_15 = false;
            }
            bool _e57 = local_15;
            if (_e57) {
                local_16 = (s_11 >= 0.0);
            } else {
                local_16 = false;
            }
            bool _e63 = local_16;
            if (_e63) {
                const float _e65 = needleW(s_11);
                return (pp * ((float(sign(was)) * (_e65 + 0.06)) - lat));
            }
        }
    }
    float2 q = (_e19 - (ax_1 * clamp(s_11, 0.0, L_1)));
    float l_3 = length(q);
    const float _e78 = needleW(clamp(s_11, 0.0, L_1));
    float w_2 = (_e78 + 0.06);
    if ((l_3 >= w_2)) {
        return (0.0).xx;
    }
    float2 side_1 = ((l_3 > 1e-5) ? (q / (max(l_3, 1e-9)).xx) : (pp * float(sign((lat + 1e-9)))));
    return (side_1 * (w_2 - l_3));
}

float2 rodPush(float2 p_10)
{
    bool local_17 = (bool)0;
    bool local_18 = (bool)0;

    float R_1 = sim.hand.more.x;
    if ((R_1 <= 0.0)) {
        return (0.0).xx;
    }
    float4 _e13 = sim.hand.rod;
    const float2 _e15 = handD(p_10, _e13.xy);
    float4 _e19 = sim.hand.rod;
    float4 _e24 = sim.hand.rod;
    const float2 _e26 = handD(_e19.xy, _e24.zw);
    float w_3 = (R_1 + 0.04);
    float ml = dot(_e26, _e26);
    if ((ml > 1e-10)) {
        float2 b_1 = (_e15 + _e26);
        float t_4 = (dot(b_1, _e26) / ml);
        float2 side_2 = (b_1 - (_e26 * t_4));
        float sl = length(side_2);
        if ((t_4 > 0.0)) {
            local_17 = (t_4 < 1.0);
        } else {
            local_17 = false;
        }
        bool _e45 = local_17;
        if (_e45) {
            local_18 = (sl < R_1);
        } else {
            local_18 = false;
        }
        bool _e50 = local_18;
        if (_e50) {
            float2 u_1 = ((sl > 1e-5) ? (side_2 / (sl).xx) : ((float2(-(_e26.y), _e26.x) * rsqrt(ml)) * float(sign(((frac(dot(p_10, float2(12.9898, 78.233))) - 0.5) + 1e-6)))));
            return (u_1 * (w_3 - sl));
        }
    }
    float l_4 = length(_e15);
    if ((l_4 >= w_3)) {
        return (0.0).xx;
    }
    return ((l_4 > 1e-5) ? ((_e15 / (max(l_4, 1e-9)).xx) * (w_3 - l_4)) : float2(w_3, 0.0));
}

float2 handPush(float2 p_11)
{
    if (IDLE_HAND) {
        return (0.0).xx;
    }
    const float2 _e4 = needlePush(p_11);
    const float2 _e5 = rodPush(p_11);
    return (_e4 + _e5);
}

float2 dropFlow(float2 p_12)
{
    float2 v_3 = (0.0).xx;
    uint k_4 = 0u;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    float2 d_4 = (float2)0;

    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e91 = k_4;
            k_4 = (_e91 + 1u);
        }
        loop_init_3 = false;
        uint _e6 = k_4;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_4;
            float4 dr = sim.drops[_e11];
            float _e16 = sim.time;
            float age = (_e16 - dr.z);
            if ((dr.w > 0.0)) {
                local_19 = (age > 0.0);
            } else {
                local_19 = false;
            }
            bool _e27 = local_19;
            if (_e27) {
                local_20 = (age < 5.0);
            } else {
                local_20 = false;
            }
            bool _e33 = local_20;
            if (_e33) {
                d_4 = (p_12 - dr.xy);
                float2 _e37 = d_4;
                float2 _e40 = sim.world;
                float2 _e41 = d_4;
                float2 _e44 = sim.world;
                d_4 = (_e37 - (_e40 * round((_e41 / _e44))));
                float2 _e49 = d_4;
                float r_4 = length(_e49);
                float x_7 = ((r_4 - (age * 7.0)) / 2.5);
                float _e59 = sim.world.x;
                float _e63 = sim.world.y;
                float fade = (1.0 - smoothstep(0.3, 0.45, (r_4 / min(_e59, _e63))));
                float2 _e71 = v_3;
                float2 _e72 = d_4;
                v_3 = (_e71 + ((_e72 / (max(r_4, 0.001)).xx) * (((dr.w * exp((-(x_7) * x_7))) * (1.0 - (age / 5.0))) * fade)));
            }
        }
    }
    float2 _e93 = v_3;
    return _e93;
}

typedef float ret_Constructarray4_float_[4];
ret_Constructarray4_float_ Constructarray4_float_(float arg0, float arg1, float arg2, float arg3) {
    float ret[4] = { arg0, arg1, arg2, arg3 };
    return ret;
}

float2 openFlow(float2 p_13)
{
    float2 v_4 = (0.0).xx;
    float wph[4] = (float[4])0;
    uint k_5 = 0u;

    float _e6 = sim.wph0_;
    float _e9 = sim.wph1_;
    float _e12 = sim.wph2_;
    float _e15 = sim.wph3_;
    wph = Constructarray4_float_(_e6, _e9, _e12, _e15);
    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_4) {
            uint _e61 = k_5;
            k_5 = (_e61 + 1u);
        }
        loop_init_4 = false;
        uint _e20 = k_5;
        if ((_e20 < 4u)) {
        } else {
            break;
        }
        {
            uint _e25 = k_5;
            float4 w_4 = sim.waves[_e25];
            float _e38 = sim.time;
            uint _e41 = k_5;
            float _e43 = wph[min(uint(_e41), 3u)];
            float ph_1 = ((((w_4.x * p_13.x) + (w_4.y * p_13.y)) + (w_4.z * _e38)) + _e43);
            float2 _e45 = v_4;
            v_4 = (_e45 + (float2(w_4.y, -(w_4.x)) * ((cos(ph_1) * w_4.w) / max(length(w_4.xy), 0.0001))));
        }
    }
    float2 _e63 = v_4;
    float _e67 = sim.weather.x;
    const float2 _e69 = dropFlow(p_13);
    const float2 _e75 = wakeFlow(p_13);
    return (((_e63 * _e67) + (IDLE_RAIN ? (0.0).xx : _e69)) + _e75);
}

float2 swayK(float2 k_6)
{
    float2 _e3 = sim.world;
    float2 q_1 = ((6.2831855).xx / _e3);
    return (round((k_6 / q_1)) * q_1);
}

float edgeSway(float2 p_14, float2 n_1, float2 flow)
{
    float t_5 = sim.time;
    float push = clamp((dot(flow, n_1) * 0.5), -0.9, 0.9);
    float4 ph_2 = sim.edgePh;
    const float2 _e18 = swayK(float2(0.747, 0.504));
    const float2 _e29 = swayK(float2(-0.252, 0.54600006));
    const float2 _e41 = swayK(float2(0.60899997, -2.0159998));
    float wob = ((sin((dot(p_14, _e18) + ((t_5 * 0.7) + ph_2.x))) * sin((dot(p_14, _e29) - ((t_5 * 0.45) + ph_2.y)))) + (0.5 * sin((dot(p_14, _e41) + ((t_5 * 1.3) + ph_2.z)))));
    return (push + (0.12 * wob));
}

bool iceOn()
{
    bool local_21 = (bool)0;

    if (HEAT_ON) {
        float _e5 = asfloat(thermal.Load(8388608));
        local_21 = (asuint(_e5) != 0u);
    } else {
        local_21 = false;
    }
    bool _e10 = local_21;
    return _e10;
}

bool pondOn()
{
    bool local_22 = (bool)0;
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;

    if (true) {
        local_22 = POND;
    } else {
        local_22 = false;
    }
    bool _e7 = local_22;
    if (_e7) {
        float _e13 = sim.pond.x;
        local_23 = (_e13 < 1.0);
    } else {
        local_23 = false;
    }
    bool _e17 = local_23;
    if (!(_e17)) {
        const bool _e21 = iceOn();
        local_24 = _e21;
    } else {
        local_24 = true;
    }
    bool _e23 = local_24;
    return _e23;
}

float2 flowWith(float2 open, float3 pd)
{
    float2 v_5 = (float2)0;

    v_5 = open;
    const bool _e3 = pondOn();
    if (_e3) {
        float gl = length(pd.yz);
        float dist = (pd.x / max(gl, 0.0001));
        float2 n_2 = (pd.yz / (max(gl, 0.0001)).xx);
        float calm = smoothstep(0.0, 1.0, dist);
        float2 _e18 = v_5;
        float2 _e19 = v_5;
        v_5 = (_e18 - (n_2 * (max(dot(_e19, n_2), 0.0) * (1.0 - calm))));
        float2 _e28 = v_5;
        v_5 = (_e28 * ((dist > 0.0) ? lerp(0.3, 1.0, calm) : 0.0));
    }
    float2 _e37 = v_5;
    return _e37;
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

uint wrapCell(int x_1, int y)
{
    uint _e5 = sim.grid.x;
    int gw = int(_e5);
    uint _e10 = sim.grid.y;
    int gh = int(_e10);
    uint _e19 = sim.grid.x;
    return ((uint(naga_mod(asint(asuint(naga_mod(y, gh)) + asuint(gh)), gh)) * _e19) + uint(naga_mod(asint(asuint(naga_mod(x_1, gw)) + asuint(gw)), gw)));
}

float blockCell(uint block, int x_2, int y_1)
{
    const uint _e6 = wrapCell(x_2, y_1);
    float _e9 = asfloat(thermal.Load(((block * MAX_CELLS) + _e6)*4));
    return _e9;
}

float3 smoothField(uint block_1, int2 i, float2 t_1)
{
    float v_6[16] = (float[16])0;
    int y_2 = int(0);
    int x_3 = (int)0;

    uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
        loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
        if (!loop_init_5) {
            int _e35 = y_2;
            y_2 = asint(asuint(_e35) + asuint(int(1)));
        }
        loop_init_5 = false;
        int _e6 = y_2;
        if ((_e6 < int(4))) {
        } else {
            break;
        }
        {
            x_3 = int(0);
            uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
            bool loop_init_6 = true;
            while(true) {
                if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
                loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
                if (!loop_init_6) {
                    int _e32 = x_3;
                    x_3 = asint(asuint(_e32) + asuint(int(1)));
                }
                loop_init_6 = false;
                int _e11 = x_3;
                if ((_e11 < int(4))) {
                } else {
                    break;
                }
                {
                    int _e14 = y_2;
                    int _e17 = x_3;
                    int _e23 = x_3;
                    int _e28 = y_2;
                    const float _e30 = blockCell(block_1, asint(asuint(asint(asuint(i.x) - asuint(int(1)))) + asuint(_e23)), asint(asuint(asint(asuint(i.y) - asuint(int(1)))) + asuint(_e28)));
                    v_6[min(uint(asint(asuint(asint(asuint(_e14) * asuint(int(4)))) + asuint(_e17))), 15u)] = _e30;
                }
            }
        }
    }
    float _e38 = v_6[5];
    float _e40 = v_6[6];
    float _e44 = v_6[9];
    float _e46 = v_6[10];
    float val = lerp(lerp(_e38, _e40, t_1.x), lerp(_e44, _e46, t_1.x), t_1.y);
    float _e52 = v_6[6];
    float _e54 = v_6[4];
    float _e57 = v_6[7];
    float _e59 = v_6[5];
    float _e64 = v_6[10];
    float _e66 = v_6[8];
    float _e69 = v_6[11];
    float _e71 = v_6[9];
    float gx = (lerp(lerp((_e52 - _e54), (_e57 - _e59), t_1.x), lerp((_e64 - _e66), (_e69 - _e71), t_1.x), t_1.y) * 0.5);
    float _e80 = v_6[9];
    float _e82 = v_6[1];
    float _e85 = v_6[10];
    float _e87 = v_6[2];
    float _e92 = v_6[13];
    float _e94 = v_6[5];
    float _e97 = v_6[14];
    float _e99 = v_6[6];
    float gy = (lerp(lerp((_e80 - _e82), (_e85 - _e87), t_1.x), lerp((_e92 - _e94), (_e97 - _e99), t_1.x), t_1.y) * 0.5);
    return float3(val, gx, gy);
}

float shoreDist(float3 pd_1)
{
    return (pd_1.x / max(length(pd_1.yz), 0.0001));
}

float3 pondWith(float2 p_15, float2 open_1)
{
    float3 e = float3(1.0, 0.0, 0.0);
    bool local_25 = (bool)0;

    const bool _e7 = pondOn();
    if (!(_e7)) {
        float3 _e9 = e;
        return _e9;
    }
    float2 u_2 = (p_15 - (0.5).xx);
    int2 i_1 = naga_f2i32(floor(u_2));
    float2 t_6 = (u_2 - floor(u_2));
    if (true) {
        float _e25 = sim.pond.x;
        local_25 = (_e25 < 1.0);
    } else {
        local_25 = false;
    }
    bool _e29 = local_25;
    if (_e29) {
        const float3 _e31 = smoothField(1u, i_1, t_6);
        float _e35 = sim.pond.x;
        e = float3((_e35 - _e31.x), _e31.yz);
        float gl_1 = length(_e31.yz);
        if ((gl_1 > 1e-5)) {
            float _e45 = e.x;
            const float _e49 = edgeSway(p_15, (_e31.yz / (gl_1).xx), open_1);
            e.x = (_e45 + (_e49 * gl_1));
        }
    }
    const bool _e52 = iceOn();
    if (_e52) {
        const float3 _e54 = smoothField(3u, i_1, t_6);
        float3 ice = float3((0.5 - _e54.x), _e54.yz);
        const float _e60 = shoreDist(ice);
        float3 _e61 = e;
        const float _e62 = shoreDist(_e61);
        if ((_e60 < _e62)) {
            e = ice;
        }
    }
    float3 _e64 = e;
    return _e64;
}

bool inIce(float2 p_16)
{
    const bool _e1 = iceOn();
    if (!(_e1)) {
        return false;
    }
    float2 u_3 = (p_16 - (0.5).xx);
    int2 i_2 = naga_f2i32(floor(u_3));
    float2 t_7 = (u_3 - floor(u_3));
    const float _e14 = blockCell(3u, i_2.x, i_2.y);
    const float _e20 = blockCell(3u, asint(asuint(i_2.x) + asuint(int(1))), i_2.y);
    const float _e28 = blockCell(3u, i_2.x, asint(asuint(i_2.y) + asuint(int(1))));
    const float _e36 = blockCell(3u, asint(asuint(i_2.x) + asuint(int(1))), asint(asuint(i_2.y) + asuint(int(1))));
    return (lerp(lerp(_e14, _e20, t_7.x), lerp(_e28, _e36, t_7.x), t_7.y) > 0.97);
}

float2 wrapPos(float2 p_17)
{
    float2 _e3 = sim.world;
    float2 _e6 = sim.world;
    return (p_17 - (_e3 * floor((p_17 / _e6))));
}

float heatCell(int x_4, int y_3)
{
    uint _e5 = sim.grid.x;
    int gw_1 = int(_e5);
    uint _e10 = sim.grid.y;
    int gh_1 = int(_e10);
    uint _e20 = sim.grid.x;
    float _e28 = asfloat(thermal.Load(((uint(naga_mod(asint(asuint(naga_mod(y_3, gh_1)) + asuint(gh_1)), gh_1)) * _e20) + uint(naga_mod(asint(asuint(naga_mod(x_4, gw_1)) + asuint(gw_1)), gw_1)))*4));
    return _e28;
}

float reefCell(int x_5, int y_4)
{
    const uint _e3 = wrapCell(x_5, y_4);
    uint _e5 = asuint(stoneCells.Load(_e3*4));
    return (float((_e5 & 65535u)) / 64.0);
}

float3 heatSample(float2 p_18)
{
    if (false) {
        return float3(16.0, 0.0, 0.0);
    }
    float2 u_4 = (p_18 - (0.5).xx);
    int2 i_3 = naga_f2i32(floor(u_4));
    float2 t_8 = (u_4 - floor(u_4));
    const float _e15 = heatCell(i_3.x, i_3.y);
    const float _e20 = heatCell(asint(asuint(i_3.x) + asuint(int(1))), i_3.y);
    const float _e25 = heatCell(i_3.x, asint(asuint(i_3.y) + asuint(int(1))));
    const float _e32 = heatCell(asint(asuint(i_3.x) + asuint(int(1))), asint(asuint(i_3.y) + asuint(int(1))));
    return float3(lerp(lerp(_e15, _e20, t_8.x), lerp(_e25, _e32, t_8.x), t_8.y), lerp((_e20 - _e15), (_e32 - _e25), t_8.y), lerp((_e25 - _e15), (_e32 - _e20), t_8.x));
}

uint naga_f2u32(float value) {
    return uint(clamp(value, 0.0, 4294967000.0));
}

void depositHeat(float2 p_19, float e_1)
{
    bool local_26 = (bool)0;

    if (HEAT_ON) {
        local_26 = (e_1 > 0.0);
    } else {
        local_26 = false;
    }
    bool _e8 = local_26;
    if (_e8) {
        const uint _e10 = heatAccAt();
        const uint _e11 = cellOf(p_19);
        uint _e19; ledger.InterlockedAdd((_e10 + _e11)*4, naga_f2u32(((e_1 * 1048576.0) + 0.5)), _e19);
        return;
    } else {
        return;
    }
}

bool claimed(uint a_1, uint v_7)
{
    _atomic_compare_exchange_result_Uint_4_ _e5; ledger.InterlockedCompareExchange(a_1*4, 0u, v_7, _e5.old_value);
    _e5.exchanged = (_e5.old_value == 0u);
    return _e5.exchanged;
}

float deriveMetab(Genome g_3)
{
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;

    const bool _e50 = sheathOf(g_3);
    const bool _e55 = pierceOf(g_3);
    if (!((g_3.dev.x >= 2147483648u))) {
        local_27 = (g_3.tail.x > 0.0);
    } else {
        local_27 = true;
    }
    bool _e79 = local_27;
    if (_e79) {
        local_28 = (g_3.adhesion > 0.15);
    } else {
        local_28 = false;
    }
    bool _e86 = local_28;
    return ((((((((((((((0.012 + (0.0032 * g_3.force)) + (0.012 * g_3.radius)) + (0.00012 * g_3.lifespan)) + (0.003 * (1.0 - g_3.advect))) + (0.004 * g_3.size)) + ((0.018 * g_3.swim) * (1.0 - g_3.photo))) + (0.006 * g_3.align)) + (0.004 * g_3.adhesion)) + (0.012 * g_3.calcify)) + (0.012 * abs(g_3.tail.z))) + (_e50 ? 0.008 : 0.0)) + (_e55 ? 0.008 : 0.0)) + (((0.0 * g_3.beat.x) * g_3.beat.y) * float(_e86))) * 0.75);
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

void finalize(uint slot_1)
{
    float _e4 = asfloat(genomes.Load(96+slot_1*224));
    float _e6 = asfloat(genomes.Load(100+slot_1*224));
    float _e9 = asfloat(genomes.Load(104+slot_1*224));
    float s_12 = max(((_e4 + _e6) + _e9), 0.001);
    float _e15 = asfloat(genomes.Load(96+slot_1*224));
    genomes.Store(96+slot_1*224, asuint((_e15 / s_12)));
    float _e19 = asfloat(genomes.Load(100+slot_1*224));
    genomes.Store(100+slot_1*224, asuint((_e19 / s_12)));
    float _e23 = asfloat(genomes.Load(104+slot_1*224));
    genomes.Store(104+slot_1*224, asuint((_e23 / s_12)));
    Genome _e26 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(slot_1*224+0+0)), asuint(genomes.Load4(slot_1*224+0+16)), asuint(genomes.Load4(slot_1*224+0+32))), asuint(genomes.Load4(slot_1*224+48)), asfloat(genomes.Load(slot_1*224+64)), asfloat(genomes.Load(slot_1*224+68)), asfloat(genomes.Load(slot_1*224+72)), asfloat(genomes.Load(slot_1*224+76)), asfloat(genomes.Load(slot_1*224+80)), asfloat(genomes.Load(slot_1*224+84)), asfloat(genomes.Load(slot_1*224+88)), asfloat(genomes.Load(slot_1*224+92)), asfloat(genomes.Load(slot_1*224+96)), asfloat(genomes.Load(slot_1*224+100)), asfloat(genomes.Load(slot_1*224+104)), asfloat(genomes.Load(slot_1*224+108)), asfloat(genomes.Load(slot_1*224+112)), asfloat(genomes.Load(slot_1*224+116)), asfloat(genomes.Load(slot_1*224+120)), asfloat(genomes.Load(slot_1*224+124)), asfloat(genomes.Load(slot_1*224+128)), asfloat(genomes.Load(slot_1*224+132)), asfloat(genomes.Load(slot_1*224+136)), asfloat(genomes.Load(slot_1*224+140)), asfloat(genomes.Load(slot_1*224+144)), asfloat(genomes.Load(slot_1*224+148)), asfloat(genomes.Load(slot_1*224+152)), asuint(genomes.Load(slot_1*224+156)), asuint(genomes.Load(slot_1*224+160)), asuint(genomes.Load(slot_1*224+164)), asfloat(genomes.Load(slot_1*224+168)), asuint(genomes.Load(slot_1*224+172)), asfloat(genomes.Load(slot_1*224+176)), asfloat(genomes.Load(slot_1*224+180)), asfloat(genomes.Load(slot_1*224+184)), asfloat(genomes.Load(slot_1*224+188)), asfloat(genomes.Load4(slot_1*224+192)), asfloat(genomes.Load4(slot_1*224+208)));
    const float _e27 = deriveMetab(_e26);
    genomes.Store(80+slot_1*224, asuint(_e27));
    Genome _e29 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(slot_1*224+0+0)), asuint(genomes.Load4(slot_1*224+0+16)), asuint(genomes.Load4(slot_1*224+0+32))), asuint(genomes.Load4(slot_1*224+48)), asfloat(genomes.Load(slot_1*224+64)), asfloat(genomes.Load(slot_1*224+68)), asfloat(genomes.Load(slot_1*224+72)), asfloat(genomes.Load(slot_1*224+76)), asfloat(genomes.Load(slot_1*224+80)), asfloat(genomes.Load(slot_1*224+84)), asfloat(genomes.Load(slot_1*224+88)), asfloat(genomes.Load(slot_1*224+92)), asfloat(genomes.Load(slot_1*224+96)), asfloat(genomes.Load(slot_1*224+100)), asfloat(genomes.Load(slot_1*224+104)), asfloat(genomes.Load(slot_1*224+108)), asfloat(genomes.Load(slot_1*224+112)), asfloat(genomes.Load(slot_1*224+116)), asfloat(genomes.Load(slot_1*224+120)), asfloat(genomes.Load(slot_1*224+124)), asfloat(genomes.Load(slot_1*224+128)), asfloat(genomes.Load(slot_1*224+132)), asfloat(genomes.Load(slot_1*224+136)), asfloat(genomes.Load(slot_1*224+140)), asfloat(genomes.Load(slot_1*224+144)), asfloat(genomes.Load(slot_1*224+148)), asfloat(genomes.Load(slot_1*224+152)), asuint(genomes.Load(slot_1*224+156)), asuint(genomes.Load(slot_1*224+160)), asuint(genomes.Load(slot_1*224+164)), asfloat(genomes.Load(slot_1*224+168)), asuint(genomes.Load(slot_1*224+172)), asfloat(genomes.Load(slot_1*224+176)), asfloat(genomes.Load(slot_1*224+180)), asfloat(genomes.Load(slot_1*224+184)), asfloat(genomes.Load(slot_1*224+188)), asfloat(genomes.Load4(slot_1*224+192)), asfloat(genomes.Load4(slot_1*224+208)));
    const float3 _e31 = roleColor(_e29, 0u);
    float4 _e33 = float4(_e31, 1.0);
    genomes.Store(156+slot_1*224, asuint((uint(round(clamp(_e33[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e33[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e33[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e33[3], 0.0, 1.0) * 255.0)) << 24)));
    return;
}

bool claimSlot(uint k_7)
{
    uint c_1 = 0u;

    const bool _e4 = claimed((META_SLOT + k_7), 1u);
    if (!(_e4)) {
        return false;
    }
    const uint _e7 = splBase();
    uint o_1 = ((_e7 + SPL_CAUSE) + (k_7 * SPL_NC));
    uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
    bool loop_init_7 = true;
    while(true) {
        if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
        loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
        if (!loop_init_7) {
            uint _e24 = c_1;
            c_1 = (_e24 + 1u);
        }
        loop_init_7 = false;
        uint _e15 = c_1;
        if ((_e15 < SPL_NC)) {
        } else {
            break;
        }
        {
            uint _e19 = c_1;
            { uint dummy_8 = 0; ledger.InterlockedExchange((o_1 + _e19)*4, 0u, dummy_8); }
        }
    }
    return true;
}

uint allocSlot(inout uint s_7)
{
    uint t_2 = 0u;

    uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
    bool loop_init_8 = true;
    while(true) {
        if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
        loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
        if (!loop_init_8) {
            uint _e15 = t_2;
            t_2 = (_e15 + 1u);
        }
        loop_init_8 = false;
        uint _e3 = t_2;
        if ((_e3 < 12u)) {
        } else {
            break;
        }
        {
            uint _e6 = s_7;
            const uint _e7 = pcg(_e6);
            s_7 = _e7;
            uint _e9 = s_7;
            uint k_9 = (FIRST_LIFE + naga_mod(_e9, 1019u));
            const bool _e13 = claimSlot(k_9);
            if (_e13) {
                return k_9;
            }
        }
    }
    return NONE;
}

void randomInto(uint slot_2, inout uint s_8, float t_3)
{
    Genome g_4 = (Genome)0;
    uint r_2 = 0u;

    uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
    bool loop_init_9 = true;
    while(true) {
        if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
        loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
        if (!loop_init_9) {
            uint _e31 = r_2;
            r_2 = (_e31 + 1u);
        }
        loop_init_9 = false;
        uint _e6 = r_2;
        if ((_e6 < 3u)) {
        } else {
            break;
        }
        {
            uint _e10 = r_2;
            const float4 _e12 = r4_(s_8);
            const float4 _e14 = r4_(s_8);
            const float4 _e16 = r4_(s_8);
            const float4 _e18 = r4_(s_8);
            g_4.sig[min(uint(_e10), 2u)] = uint4(uint((int(round(clamp(_e12[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e12[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e12[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e12[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24)), uint((int(round(clamp(_e14[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e14[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e14[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e14[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24)), uint((int(round(clamp(_e16[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e16[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e16[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e16[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24)), uint((int(round(clamp(_e18[0], -1.0, 1.0) * 127.0)) & 0xFF) | ((int(round(clamp(_e18[1], -1.0, 1.0) * 127.0)) & 0xFF) << 8) | ((int(round(clamp(_e18[2], -1.0, 1.0) * 127.0)) & 0xFF) << 16) | ((int(round(clamp(_e18[3], -1.0, 1.0) * 127.0)) & 0xFF) << 24)));
            uint _e22 = r_2;
            const float _e24 = rnd(s_8);
            const float _e25 = rnd(s_8);
            const float _e26 = rnd(s_8);
            const float _e27 = rnd(s_8);
            float4 _e28 = float4(_e24, _e25, _e26, _e27);
            g_4.dev[min(uint(_e22), 3u)] = (uint(round(clamp(_e28[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e28[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e28[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e28[3], 0.0, 1.0) * 255.0)) << 24);
        }
    }
    const float _e35 = rnd(s_8);
    const float _e36 = rnd(s_8);
    const float _e37 = rnd(s_8);
    float4 _e39 = float4(0.0, _e35, _e36, _e37);
    g_4.dev.w = (uint(round(clamp(_e39[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e39[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e39[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e39[3], 0.0, 1.0) * 255.0)) << 24);
    const float _e42 = rnd(s_8);
    g_4.radius = lerp(0.5, 0.95, _e42);
    const float _e47 = rnd(s_8);
    g_4.beta = lerp(0.2, 0.4, _e47);
    const float _e52 = rnd(s_8);
    g_4.force = lerp(2.0, 10.0, _e52);
    const float _e57 = rnd(s_8);
    g_4.drag = lerp(0.03, 0.15, _e57);
    const float _e62 = rnd(s_8);
    g_4.lifespan = lerp(50.0, 220.0, _e62);
    const float _e67 = rnd(s_8);
    g_4.reproE = lerp(0.9, 2.2, _e67);
    const float _e72 = rnd(s_8);
    g_4.share = lerp(0.35, 0.55, _e72);
    const float _e77 = rnd(s_8);
    g_4.dGlint = _e77;
    const float _e79 = rnd(s_8);
    g_4.dHusk = (_e79 * 0.6);
    const float _e82 = rnd(s_8);
    g_4.dFlesh = (_e82 * _e82);
    const float _e86 = rnd(s_8);
    g_4.mutRate = lerp(0.005, 0.025, _e86);
    const float _e91 = rnd(s_8);
    g_4.hue = _e91;
    const float _e93 = rnd(s_8);
    g_4.sat = lerp(0.6, 1.0, _e93);
    const float _e98 = rnd(s_8);
    g_4.lum = lerp(0.5, 0.72, _e98);
    const float _e103 = rnd(s_8);
    g_4.size = lerp(0.6, 1.6, _e103);
    const float _e108 = rnd(s_8);
    g_4.shape = floor((_e108 * 12.0));
    const float _e112 = rnd(s_8);
    g_4.pulse = (_e112 * _e112);
    const float _e116 = rnd(s_8);
    g_4.roleHue = ((_e116 - 0.5) * 0.3);
    const float _e122 = rnd(s_8);
    g_4.advect = lerp(0.1, 0.9, _e122);
    const float _e126 = rnd(s_8);
    g_4.swim = ((_e126 * _e126) * 1.6);
    const float _e132 = rnd(s_8);
    g_4.align = (_e132 * 0.8);
    const float _e135 = rnd(s_8);
    g_4.photo = ((_e135 > 0.5) ? _e135 : 0.0);
    const float _e141 = rnd(s_8);
    g_4.adhesion = ((_e141 > 0.5) ? _e141 : 0.0);
    const float _e147 = rnd(s_8);
    g_4.calcify = ((_e147 > 0.7) ? _e147 : 0.0);
    const float _e154 = gauss(s_8);
    g_4.topt = clamp((t_3 + (_e154 * 3.0)), 0.0, 45.0);
    const float _e162 = rnd(s_8);
    g_4.tol = lerp(3.0, 10.0, _e162);
    const float _e167 = rnd(s_8);
    const float _e171 = rnd(s_8);
    const float _e176 = rnd(s_8);
    const float _e180 = rnd(s_8);
    const float _e184 = rnd(s_8);
    g_4.beat = float4(((_e171 < 0.25) ? lerp(0.15, 0.5, _e167) : 0.0), lerp(0.5, 2.5, _e176), lerp(0.3, 1.2, _e180), float((_e184 < 0.25)));
    const float _e190 = rnd(s_8);
    const float _e194 = rnd(s_8);
    const float _e199 = rnd(s_8);
    const float _e200 = rnd(s_8);
    const float _e204 = rnd(s_8);
    g_4.tail = float4(((_e194 < 0.2) ? lerp(0.3, 1.0, _e190) : 0.0), _e199, ((_e204 < 0.3) ? lerp(-0.6, 1.0, _e200) : 0.0), 0.0);
    const float _e211 = rnd(s_8);
    const float _e214 = rnd(s_8);
    g_4.tail.w = ((_e211 < 0.3) ? lerp(0.5, 1.0, _e214) : 0.0);
    g_4.parent = 0u;
    uint _e228; ledger.InterlockedAdd(4, 1u, _e228);
    g_4.serial = (_e228 + 1u);
    float _e234 = sim.time;
    g_4.born = _e234;
    g_4.depth = 0u;
    Genome _e239 = g_4;
    {
        Genome _value2 = _e239;
        {
            uint4 _value3[3] = _value2.sig;
            genomes.Store4(slot_2*224+0+0, asuint(_value3[0]));
            genomes.Store4(slot_2*224+0+16, asuint(_value3[1]));
            genomes.Store4(slot_2*224+0+32, asuint(_value3[2]));
        }
        genomes.Store4(slot_2*224+48, asuint(_value2.dev));
        genomes.Store(slot_2*224+64, asuint(_value2.radius));
        genomes.Store(slot_2*224+68, asuint(_value2.beta));
        genomes.Store(slot_2*224+72, asuint(_value2.force));
        genomes.Store(slot_2*224+76, asuint(_value2.drag));
        genomes.Store(slot_2*224+80, asuint(_value2.metab));
        genomes.Store(slot_2*224+84, asuint(_value2.lifespan));
        genomes.Store(slot_2*224+88, asuint(_value2.reproE));
        genomes.Store(slot_2*224+92, asuint(_value2.share));
        genomes.Store(slot_2*224+96, asuint(_value2.dGlint));
        genomes.Store(slot_2*224+100, asuint(_value2.dHusk));
        genomes.Store(slot_2*224+104, asuint(_value2.dFlesh));
        genomes.Store(slot_2*224+108, asuint(_value2.mutRate));
        genomes.Store(slot_2*224+112, asuint(_value2.hue));
        genomes.Store(slot_2*224+116, asuint(_value2.sat));
        genomes.Store(slot_2*224+120, asuint(_value2.lum));
        genomes.Store(slot_2*224+124, asuint(_value2.size));
        genomes.Store(slot_2*224+128, asuint(_value2.shape));
        genomes.Store(slot_2*224+132, asuint(_value2.pulse));
        genomes.Store(slot_2*224+136, asuint(_value2.roleHue));
        genomes.Store(slot_2*224+140, asuint(_value2.advect));
        genomes.Store(slot_2*224+144, asuint(_value2.swim));
        genomes.Store(slot_2*224+148, asuint(_value2.align));
        genomes.Store(slot_2*224+152, asuint(_value2.photo));
        genomes.Store(slot_2*224+156, asuint(_value2.col));
        genomes.Store(slot_2*224+160, asuint(_value2.parent));
        genomes.Store(slot_2*224+164, asuint(_value2.serial));
        genomes.Store(slot_2*224+168, asuint(_value2.born));
        genomes.Store(slot_2*224+172, asuint(_value2.depth));
        genomes.Store(slot_2*224+176, asuint(_value2.adhesion));
        genomes.Store(slot_2*224+180, asuint(_value2.calcify));
        genomes.Store(slot_2*224+184, asuint(_value2.topt));
        genomes.Store(slot_2*224+188, asuint(_value2.tol));
        genomes.Store4(slot_2*224+192, asuint(_value2.beat));
        genomes.Store4(slot_2*224+208, asuint(_value2.tail));
    }
    finalize(slot_2);
    return;
}

uint newId()
{
    uint id_2 = (uint)0;

    uint _e3; ledger.InterlockedAdd(0, 1u, _e3);
    id_2 = _e3;
    uint _e5 = id_2;
    if ((_e5 == NONE)) {
        uint _e11; ledger.InterlockedAdd(0, 1u, _e11);
        id_2 = _e11;
    }
    uint _e12 = id_2;
    return _e12;
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

float rockGrad(float2 c_2, float2 f_2, float2 cells, uint seed, uint salt)
{
    uint2 m = naga_f2u32((c_2 - (cells * floor((c_2 / cells)))));
    const uint _e18 = pcg((((m.x * 7919u) + (m.y * 104729u)) + salt));
    const uint _e20 = pcg((seed ^ _e18));
    float h_1 = (float((_e20 >> 8u)) / 16777216.0);
    return (dot(((float2(h_1, frac((h_1 * 37.17))) * 2.0) - (1.0).xx), f_2) * 1.3);
}

float rockNoise(float2 p_20, float size, uint seed_1, uint salt_1)
{
    float2 _e8 = sim.world;
    float2 cells_1 = max((1.0).xx, round((_e8 / (size).xx)));
    float2 _e15 = sim.world;
    float2 q_2 = ((p_20 / _e15) * cells_1);
    float2 c_5 = floor(q_2);
    float2 f_3 = (q_2 - c_5);
    float2 w_5 = (((f_3 * f_3) * f_3) * ((f_3 * ((f_3 * 6.0) - (15.0).xx)) + (10.0).xx));
    const float _e32 = rockGrad(c_5, f_3, cells_1, seed_1, salt_1);
    const float _e41 = rockGrad((c_5 + float2(1.0, 0.0)), (f_3 - float2(1.0, 0.0)), cells_1, seed_1, salt_1);
    const float _e52 = rockGrad((c_5 + float2(0.0, 1.0)), (f_3 - float2(0.0, 1.0)), cells_1, seed_1, salt_1);
    const float _e61 = rockGrad((c_5 + float2(1.0, 1.0)), (f_3 - float2(1.0, 1.0)), cells_1, seed_1, salt_1);
    float n_3 = lerp(lerp(_e32, _e41, w_5.x), lerp(_e52, _e61, w_5.x), w_5.y);
    return clamp((0.5 + (0.9 * n_3)), 0.0, 1.0);
}

float reefGround(float2 p_21)
{
    float _e5 = sim.rock.z;
    uint seed_2 = naga_f2u32(_e5);
    const float _e10 = rockNoise(p_21, 9.8, seed_2, 21u);
    const float _e14 = rockNoise(p_21, 9.8, seed_2, 22u);
    float2 w_6 = (p_21 + (((float2(_e10, _e14) - (0.5).xx) * 1.2) * 14.0));
    const float _e24 = rockNoise(w_6, 14.0, seed_2, 23u);
    const float _e30 = rockNoise(w_6, 4.9, seed_2, 24u);
    return ((2.0 * smoothstep(0.25, 0.75, ((0.7 * _e24) + (0.3 * _e30)))) - 1.0);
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

[numthreads(256, 1, 1)]
void matterMain(uint3 gid : SV_DispatchThreadID, uint l : SV_GroupIndex)
{
    if (l == 0) {
        stoneN = (uint)0;
    }
    if (l == 0) {
        stoneBase = (uint)0;
    }
    GroupMemoryBarrierWithGroupSync();
    uint slot = NONE;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    Particle p = (Particle)0;
    bool local_2 = (bool)0;
    float wear = 1.0;
    bool local_3 = (bool)0;
    uint s = (uint)0;
    float2 vel = (float2)0;
    bool local_4 = (bool)0;
    bool spark = false;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;

    uint i_4 = gid.x;
    if ((l == 0u)) {
        { uint dummy_9 = 0; InterlockedExchange(stoneN, 0u, dummy_9); }
    }
    GroupMemoryBarrierWithGroupSync();
    uint _e11 = sim.count;
    if ((i_4 < _e11)) {
        uint _e18 = asuint(sortedFull.Load(16+i_4*40));
        if (!((_e18 == STONE))) {
            uint _e27 = asuint(sortedFull.Load(16+i_4*40));
            local_1 = (_e27 == FRAMBOID);
        } else {
            local_1 = true;
        }
        bool _e31 = local_1;
        local = _e31;
    } else {
        local = false;
    }
    bool _e33 = local;
    if (_e33) {
        uint _e36; InterlockedAdd(stoneN, 1u, _e36);
        slot = _e36;
    }
    GroupMemoryBarrierWithGroupSync();
    if ((l == 0u)) {
        uint _e43; InterlockedOr(stoneN, 0, _e43);
        uint _e44; frameCtr.InterlockedAdd(36, _e43, _e44);
        stoneBase = _e44;
    }
    GroupMemoryBarrierWithGroupSync();
    uint _e46 = stoneBase;
    GroupMemoryBarrierWithGroupSync();
    uint _e47 = slot;
    if ((_e47 != NONE)) {
        uint _e51 = slot;
        stoneList.Store((_e46 + _e51)*4, asuint(i_4));
    }
    uint _e56 = sim.count;
    if ((i_4 >= _e56)) {
        return;
    }
    Particle _e60 = ConstructParticle(asfloat(sortedFull.Load2(i_4*40+0)), asfloat(sortedFull.Load2(i_4*40+8)), asuint(sortedFull.Load(i_4*40+16)), asfloat(sortedFull.Load(i_4*40+20)), asfloat(sortedFull.Load(i_4*40+24)), asuint(sortedFull.Load(i_4*40+28)), asuint(sortedFull.Load(i_4*40+32)), asuint(sortedFull.Load(i_4*40+36)));
    p = _e60;
    uint _e63 = p.kind;
    if ((_e63 >= FIRST_LIFE)) {
        return;
    }
    uint _e67 = p.kind;
    if (!((_e67 == STONE))) {
        uint _e74 = p.kind;
        local_2 = (_e74 == FRAMBOID);
    } else {
        local_2 = true;
    }
    bool _e78 = local_2;
    if (_e78) {
        uint _e82 = p.kind;
        bool framboid = (_e82 == FRAMBOID);
        if (framboid) {
            uint _e87 = sim.frame;
            uint _e89 = p.id;
            if ((((_e87 + _e89) & 7u) == 0u)) {
                float2 _e96 = p.pos;
                float _e99 = sim.dt;
                depositHeat(_e96, ((1.5 * _e99) * 8.0));
            }
            float2 _e105 = p.pos;
            const float3 _e106 = heatSample(_e105);
            wear = pow(2.0, ((_e106.x - 16.0) / 10.0));
        } else {
            uint _e115 = p.info;
            if (((_e115 & 15u) != 0u)) {
                float2 _e121 = p.pos;
                float2 u_5 = (_e121 - (0.5).xx);
                int2 i0_ = naga_f2i32(floor(u_5));
                float2 t_9 = (u_5 - floor(u_5));
                const float _e131 = reefCell(i0_.x, i0_.y);
                const float _e136 = reefCell(asint(asuint(i0_.x) + asuint(int(1))), i0_.y);
                const float _e143 = reefCell(i0_.x, asint(asuint(i0_.y) + asuint(int(1))));
                const float _e150 = reefCell(asint(asuint(i0_.x) + asuint(int(1))), asint(asuint(i0_.y) + asuint(int(1))));
                float here = lerp(lerp(_e131, _e136, t_9.x), lerp(_e143, _e150, t_9.x), t_9.y);
                wear = lerp(3.0, 0.3, smoothstep(2.0, 8.0, here));
                uint _e163 = sim.frame;
                if ((((_e163 + (i_4 >> 6u)) & 7u) == 0u)) {
                    float2 _e172 = p.pos;
                    const float _e173 = reefGround(_e172);
                    float holds = (14.0 * lerp(0.15, 1.0, smoothstep(0.4, 1.0, _e173)));
                    float _e182 = wear;
                    wear = (_e182 + (32.0 * max(0.0, (here - holds))));
                }
            }
        }
        float _e190 = p.energy;
        float _e193 = sim.dt;
        float _e194 = wear;
        p.energy = (_e190 - (_e193 * _e194));
        float _e198 = p.age;
        float _e201 = sim.dt;
        p.age = (_e198 + _e201);
        p.vel = (0.0).xx;
        float _e207 = p.energy;
        if ((_e207 <= 0.0)) {
            if (!(framboid)) {
                uint _e214 = p.info;
                local_3 = ((_e214 & 15u) != 0u);
            } else {
                local_3 = false;
            }
            bool reefGrain = local_3;
            p.kind = SILT;
            p.energy = 0.0;
            p.age = 0.0;
            uint _e229 = p.info;
            p.info = (((_e229 & 4294967232u) | (framboid ? 13u : 7u)) | (reefGrain ? 16u : 0u));
        }
        Particle _e242 = p;
        {
            Particle _value3 = _e242;
            parts.Store2(i_4*40+0, asuint(_value3.pos));
            parts.Store2(i_4*40+8, asuint(_value3.vel));
            parts.Store(i_4*40+16, asuint(_value3.kind));
            parts.Store(i_4*40+20, asuint(_value3.energy));
            parts.Store(i_4*40+24, asuint(_value3.age));
            parts.Store(i_4*40+28, asuint(_value3.id));
            parts.Store(i_4*40+32, asuint(_value3.col));
            parts.Store(i_4*40+36, asuint(_value3.info));
        }
        return;
    }
    uint _e244 = p.id;
    uint _e249 = sim.frame;
    uint _e254 = sim.seed;
    const uint _e256 = pcg(((_e249 * 2654435761u) + _e254));
    const uint _e258 = pcg(((_e244 * 1664525u) ^ _e256));
    s = _e258;
    float2 _e261 = p.pos;
    const float3 _e262 = heatSample(_e261);
    float T = _e262.x;
    float warm = ((T - 16.0) / 10.0);
    float _e270 = sim.tbg;
    float hot = (T - _e270);
    float _e274 = sim.dt;
    float keep = exp((-(_e274) / 0.5));
    const float _e279 = rnd(s);
    const float _e282 = rnd(s);
    float _e291 = sim.dt;
    float2 kick = (float2((_e279 - 0.5), (_e282 - 0.5)) * ((0.5 * sqrt((((1.0 - (keep * keep)) * _e291) / 1.0))) * (HEAT_ON ? (sqrt((max(T, 0.0) + 10.0)) / 5.0990195) : 1.0)));
    float2 _e311 = p.pos;
    const float2 _e312 = openFlow(_e311);
    float2 _e314 = p.pos;
    const float3 _e315 = pondWith(_e314, _e312);
    const float2 _e316 = flowWith(_e312, _e315);
    float2 _e318 = p.vel;
    float2 w_7 = (_e318 - _e316);
    float2 jit = ((w_7 * (keep * min(1.0, (0.05 / max(length(w_7), 1e-6))))) + kick);
    vel = (_e316 + jit);
    bool dryHere = (_e315.x < 0.0);
    const bool _e335 = pondOn();
    if (_e335) {
        const float _e336 = shoreDist(_e315);
        float pull = sim.pond.w;
        if (dryHere) {
            vel = (0.0).xx;
        } else {
            if ((pull > 0.0)) {
                local_4 = (_e336 < 1.2);
            } else {
                local_4 = false;
            }
            bool _e350 = local_4;
            if (_e350) {
                float2 _e351 = vel;
                vel = (_e351 + ((_e315.yz / (max(length(_e315.yz), 0.0001)).xx) * ((1.2 * pull) * (1.0 - (_e336 / 1.2)))));
            }
        }
    }
    float2 _e369 = p.pos;
    const bool _e370 = inIce(_e369);
    if (_e370) {
        vel = (0.0).xx;
    }
    float2 _e374 = p.pos;
    float2 _e375 = vel;
    float _e378 = sim.dt;
    float2 moved = (_e374 + (_e375 * _e378));
    const float2 _e381 = handPush(moved);
    const float2 _e383 = wrapPos((moved + _e381));
    float2 _e385 = p.pos;
    float2 pos_3 = (_e370 ? _e385 : _e383);
    float _e388 = p.age;
    float _e391 = sim.dt;
    p.age = (_e388 + _e391);
    uint _e394 = p.kind;
    if ((_e394 == SILT)) {
        float _e401 = sim.abio;
        if ((_e401 > 0.0)) {
            local_5 = !(dryHere);
        } else {
            local_5 = false;
        }
        bool _e408 = local_5;
        if (_e408) {
            const float _e409 = rnd(s);
            float _e412 = sim.abio;
            if ((_e409 < (_e412 * 8.08))) {
                float2 _e418 = sim.world;
                float _e421 = sim.time;
                float4 _e424[4] = sim.tide;
                float4 _e427 = sim.tidePh;
                const float _e428 = tideAt(pos_3, _e418, _e421, _e424, _e427);
                float _e431 = sim.season;
                float _e435 = sim.ambient;
                float _e442 = sim.pond.z;
                float4 _e446 = sim.duck;
                float4 _e449 = sim.duckB;
                float2 _e452 = sim.world;
                const float _e453 = duckShade(pos_3, _e446, _e449, _e452);
                const float _e457 = lampLight(pos_3, ((((_e428 * _e431) + (0.2 * _e435)) * _e442) * (1.0 - _e453)));
                float _e460 = sim.abio;
                spark = (_e409 < (((_e460 * 2.0) * clamp(_e457, 0.0, 1.0)) * (1.0 + (3.0 * smoothstep(4.0, 20.0, hot)))));
            }
        }
        bool _e476 = spark;
        if (_e476) {
            const uint _e477 = allocSlot(s);
            if ((_e477 != NONE)) {
                randomInto(_e477, s, T);
                p.kind = _e477;
                p.energy = 0.9;
                p.age = 0.0;
                const uint _e486 = newId();
                p.id = _e486;
                uint _e491 = asuint(genomes.Load(156+_e477*224));
                p.col = _e491;
                p.info = 8u;
                uint _e496 = p.id;
                noteSelf(EV_SPARK, _e477, _e496, pos_3);
                intent.Store4(i_4*16, asuint(uint4(0u, 0u, 4294967295u, 4294967295u)));
                vel = (0.0).xx;
                uint _e509; ledger.InterlockedAdd(16, 1u, _e509);
            }
        }
    } else {
        uint _e511 = p.kind;
        if ((_e511 == HUSK)) {
            float _e524 = sim.dt;
            float _e527 = p.energy;
            float rot = min((((0.011 * pow(2.5, warm)) * (dryHere ? 0.15 : 1.0)) * _e524), max(_e527, 0.0));
            float _e532 = p.energy;
            p.energy = (_e532 - rot);
            uint _e536 = sim.frame;
            uint _e538 = p.id;
            if ((((_e536 + _e538) & 7u) == 0u)) {
                float2 _e545 = p.pos;
                depositHeat(_e545, ((rot * 8.0) * 0.3));
            }
            float _e551 = p.energy;
            if ((_e551 < 0.08)) {
                uint _e557 = p.id;
                noteSelf(EV_ROT, HUSK, _e557, pos_3);
                p.kind = SILT;
                p.energy = 0.0;
                p.age = 0.0;
                uint _e566 = p.info;
                p.info = ((_e566 & 4294967232u) | 4u);
                const uint _e572 = heatAccAt();
                float2 _e576 = p.pos;
                const uint _e577 = cellOf(_e576);
                uint _e580; ledger.InterlockedOr(((_e572 + MAX_CELLS) + _e577)*4, 0, _e580);
                float pile = float(_e580);
                if (HEAT_ON) {
                    const float _e585 = rnd(s);
                    local_6 = (_e585 < ((0.1 * smoothstep(3.0, 8.0, pile)) * (1.0 - smoothstep(0.0, 6.0, hot))));
                } else {
                    local_6 = false;
                }
                bool _e599 = local_6;
                if (_e599) {
                    p.kind = FRAMBOID;
                    const float _e603 = rnd(s);
                    p.energy = (300.0 * (0.5 + _e603));
                    p.col = FRAMBOID_COL;
                    uint _e612 = p.info;
                    p.info = ((_e612 & 4294967232u) | 12u);
                    vel = (0.0).xx;
                    uint _e622; ledger.InterlockedAdd(8744, 1u, _e622);
                }
            }
        }
    }
    p.pos = pos_3;
    float2 _e625 = vel;
    p.vel = _e625;
    Particle _e628 = p;
    {
        Particle _value2 = _e628;
        parts.Store2(i_4*40+0, asuint(_value2.pos));
        parts.Store2(i_4*40+8, asuint(_value2.vel));
        parts.Store(i_4*40+16, asuint(_value2.kind));
        parts.Store(i_4*40+20, asuint(_value2.energy));
        parts.Store(i_4*40+24, asuint(_value2.age));
        parts.Store(i_4*40+28, asuint(_value2.id));
        parts.Store(i_4*40+32, asuint(_value2.col));
        parts.Store(i_4*40+36, asuint(_value2.info));
    }
    return;
}
