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

struct Lite {
    float2 pos;
    uint kr;
    uint col;
    uint vel;
    uint s0_;
    uint s1_;
    uint pad;
};

struct Heading {
    float2 dir;
    bool ok;
    uint by;
};

static const uint SILT = 0u;
static const uint CYST = 14u;
static const uint STONE = 3u;
static const uint FRAMBOID = 4u;
static const uint NONE = 4294967295u;
static const uint MAX_CELLS = 524288u;
static const uint JELLY_TORN = 1073741824u;
static const uint LIFE_WG = 128u;
static const uint LIVE_AT = 524289u;
static const uint JELLY_WALL = 65536u;
static const uint JELLY_PIERCE = 131072u;
static const uint JELLY_RENT = 262144u;
static const uint HAND_WORDS = 38732u;
static const uint H_CUTS = 34634u;
static const uint NOTE_WORDS = 16388u;
static const uint HEAT_ACC_WORDS = 1048644u;
static const uint SENSE_W = 34u;
static const uint BACK = 6u;
static const uint BW = 9u;
static const bool DIAG = false;
static const bool HEAT_ON = true;
static const bool POND = true;
static const bool COARSE = true;
static const bool IDLE_HAND = false;
static const bool IDLE_DRY = false;
static const bool IDLE_RAIN = false;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer sortedFull : register(u2);
RWByteAddressBuffer sortedLite : register(u3);
RWByteAddressBuffer cellStart : register(u6);
RWByteAddressBuffer genomes : register(u10);
RWByteAddressBuffer ledger : register(u11);
RWByteAddressBuffer livingList : register(u12);
RWByteAddressBuffer bondsNow : register(u15);
RWByteAddressBuffer sense : register(u24);
ByteAddressBuffer thermal : register(t18);

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
}

uint genOf(uint info_1)
{
    return ((info_1 >> 16u) & 255u);
}

uint turnOf(uint info_2)
{
    return ((info_2 >> 28u) & 3u);
}

uint orderOf(uint info_3)
{
    return (info_3 >> 30u);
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

bool tailCell(Genome g_1, uint info_4)
{
    bool local_88 = (bool)0;
    bool local_89 = (bool)0;
    bool local_90 = (bool)0;

    if ((g_1.dev.x < 2147483648u)) {
        local_88 = (g_1.adhesion > 0.15);
    } else {
        local_88 = false;
    }
    bool _e12 = local_88;
    if (_e12) {
        local_89 = (g_1.tail.x > 0.0);
    } else {
        local_89 = false;
    }
    bool _e20 = local_89;
    if (_e20) {
        const uint _e23 = orderOf(info_4);
        local_90 = (_e23 == 2u);
    } else {
        local_90 = false;
    }
    bool _e27 = local_90;
    return _e27;
}

Grow growAt(Genome g_2, uint info_5)
{
    Grow gr = (Grow)0;

    const Grow _e2 = growOf(g_2);
    gr = _e2;
    const bool _e4 = tailCell(g_2, info_5);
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
    bool local_91 = (bool)0;

    if ((gr_1.pattern == 4u)) {
        local_91 = ((gen & 1u) == 1u);
    } else {
        local_91 = false;
    }
    bool _e16 = local_91;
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
    bool local_92 = (bool)0;
    bool local_93 = (bool)0;

    if (!((gr_2.every == 0u))) {
        local_92 = (order >= gr_2.depth);
    } else {
        local_92 = true;
    }
    bool _e12 = local_92;
    if (!(_e12)) {
        local_93 = (naga_mod(gen_1, gr_2.every) != 0u);
    } else {
        local_93 = true;
    }
    bool _e21 = local_93;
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

float2 rot2_(float2 v, float a)
{
    float c_1 = cos(a);
    float s_2 = sin(a);
    return float2(((c_1 * v.x) - (s_2 * v.y)), ((s_2 * v.x) + (c_1 * v.y)));
}

float thermoOf(Genome g_3)
{
    return (float((g_3.dev.w & 255u)) / 255.0);
}

Thermal ConstructThermal(float arg0, float arg1, float arg2, bool arg3) {
    Thermal ret = (Thermal)0;
    ret.perf = arg0;
    ret.stress = arg1;
    ret.x = arg2;
    ret.torpid = arg3;
    return ret;
}

Thermal thermalState(Genome g_4, float t, float specBonus, float torporAt, float flat, float warm)
{
    float x_7 = ((t - g_4.topt) / max(g_4.tol, 0.5));
    float peak = (1.0 + (specBonus * (1.0 - clamp(((g_4.tol - 2.0) / 13.0), 0.0, 1.0))));
    float y_4 = ((x_7 > 0.0) ? (max((x_7 - flat), 0.0) / warm) : min((x_7 + flat), 0.0));
    bool torpid = (x_7 < -(torporAt));
    const Thermal thermal_1 = ConstructThermal((torpid ? 0.0 : (peak * exp((-(y_4) * y_4)))), smoothstep(0.3, 0.9, abs(x_7)), x_7, torpid);
    return thermal_1;
}

uint NagaBufferLengthRW(RWByteAddressBuffer buffer)
{
    uint ret;
    buffer.GetDimensions(ret);
    return ret;
}

uint handAt()
{
    return (((((NagaBufferLengthRW(ledger) - 0) / 4) - HAND_WORDS) - NOTE_WORDS) - HEAT_ACC_WORDS);
}

void sPut(uint o, float v_1)
{
    sense.Store(o*4, asuint(asuint(v_1)));
    return;
}

void sPut2_(uint o_1, float2 v_2)
{
    sense.Store(o_1*4, asuint(asuint(v_2.x)));
    sense.Store((o_1 + 1u)*4, asuint(asuint(v_2.y)));
    return;
}

uint2 bondsOf(uint i)
{
    uint _e5 = asuint(bondsNow.Load((i * BW)*4));
    uint _e12 = asuint(bondsNow.Load(((i * BW) + 1u)*4));
    return uint2(_e5, _e12);
}

uint backOf(uint i_1, uint k_3)
{
    uint _e9 = asuint(bondsNow.Load((((i_1 * BW) + 2u) + k_3)*4));
    return _e9;
}

uint backN(uint i_2)
{
    const uint _e2 = backOf(i_2, 0u);
    return min(_e2, BACK);
}

bool holdsBack(uint j, uint i_3)
{
    bool local_94 = (bool)0;
    bool r = (bool)0;
    uint k_4 = 0u;
    bool local_95 = (bool)0;

    const uint2 _e2 = bondsOf(j);
    const uint _e3 = backN(j);
    if (!((_e2.x == i_3))) {
        local_94 = (_e2.y == i_3);
    } else {
        local_94 = true;
    }
    bool _e12 = local_94;
    r = _e12;
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e30 = k_4;
            k_4 = (_e30 + 1u);
        }
        loop_init = false;
        uint _e16 = k_4;
        if ((_e16 < _e3)) {
        } else {
            break;
        }
        {
            bool _e18 = r;
            if (!(_e18)) {
                uint _e23 = k_4;
                const uint _e25 = backOf(j, (1u + _e23));
                local_95 = (_e25 == i_3);
            } else {
                local_95 = true;
            }
            bool _e28 = local_95;
            r = _e28;
        }
    }
    bool _e32 = r;
    return _e32;
}

uint pcg(uint v_3)
{
    uint s_3 = ((v_3 * 747796405u) + 2891336453u);
    uint w_1 = (((s_3 >> ((s_3 >> 28u) + 4u)) ^ s_3) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
}

float rnd(inout uint s_1)
{
    uint _e1 = s_1;
    const uint _e2 = pcg(_e1);
    s_1 = _e2;
    uint _e3 = s_1;
    return (float((_e3 >> 8u)) / 16777216.0);
}

float sdot(uint a_1, uint b)
{
    return (float(dot(int4(a_1, a_1 >> 8, a_1 >> 16, a_1 >> 24) << 24 >> 24, int4(b, b >> 8, b >> 16, b >> 24) << 24 >> 24)) * 6.200012e-5);
}

float2 handD(float2 p, float2 c)
{
    float2 d_2 = (float2)0;

    d_2 = (p - c);
    float2 _e4 = d_2;
    float2 _e7 = sim.world;
    float2 _e8 = d_2;
    float2 _e11 = sim.world;
    d_2 = (_e4 - (_e7 * round((_e8 / _e11))));
    float2 _e16 = d_2;
    return _e16;
}

bool cutAcross(float2 p_1, float2 d_3)
{
    bool local_96 = (bool)0;
    bool local_97 = (bool)0;

    float w_2 = sim.hand.more.y;
    if (true) {
        local_96 = (w_2 <= 0.0);
    } else {
        local_96 = true;
    }
    bool _e15 = local_96;
    if (_e15) {
        return false;
    }
    float4 _e20 = sim.hand.cut;
    const float2 _e22 = handD(_e20.xy, p_1);
    float4 _e26 = sim.hand.cut;
    float4 _e31 = sim.hand.cut;
    const float2 _e33 = handD(_e26.zw, _e31.xy);
    float c0_ = ((_e22.x * d_3.y) - (_e22.y * d_3.x));
    float c1_ = (((_e22.x + _e33.x) * d_3.y) - ((_e22.y + _e33.y) * d_3.x));
    float c2_ = ((-(_e22.x) * _e33.y) + (_e22.y * _e33.x));
    float c3_ = (((d_3.x - _e22.x) * _e33.y) - ((d_3.y - _e22.y) * _e33.x));
    if (((c0_ * c1_) < 0.0)) {
        local_97 = ((c2_ * c3_) < 0.0);
    } else {
        local_97 = false;
    }
    bool _e80 = local_97;
    if (_e80) {
        return true;
    }
    float t0_ = clamp((dot(-(_e22), _e33) / max(dot(_e33, _e33), 1e-8)), 0.0, 1.0);
    float t1_ = clamp((dot((d_3 - _e22), _e33) / max(dot(_e33, _e33), 1e-8)), 0.0, 1.0);
    float s0_ = clamp((dot(_e22, d_3) / max(dot(d_3, d_3), 1e-8)), 0.0, 1.0);
    float s1_ = clamp((dot((_e22 + _e33), d_3) / max(dot(d_3, d_3), 1e-8)), 0.0, 1.0);
    float m_2 = min(min(length((_e22 + (_e33 * t0_))), length(((_e22 + (_e33 * t1_)) - d_3))), min(length((_e22 - (d_3 * s0_))), length(((_e22 + _e33) - (d_3 * s1_)))));
    return (m_2 < w_2);
}

float2 wakeFlow(float2 p_2)
{
    bool local_98 = (bool)0;
    float2 v_4 = (0.0).xx;
    uint k_5 = 0u;

    float R = sim.hand.wake.x;
    if (true) {
        local_98 = (R <= 0.0);
    } else {
        local_98 = true;
    }
    bool _e14 = local_98;
    if (_e14) {
        return (0.0).xx;
    }
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e43 = k_5;
            k_5 = (_e43 + 1u);
        }
        loop_init_1 = false;
        uint _e22 = k_5;
        if ((_e22 < 20u)) {
        } else {
            break;
        }
        {
            uint _e28 = k_5;
            float4 e_1 = sim.hand.eddies[_e28];
            const float2 _e32 = handD(p_2, e_1.xy);
            float2 _e33 = v_4;
            v_4 = (_e33 + (e_1.zw * ((R * R) / (dot(_e32, _e32) + (R * R)))));
        }
    }
    float2 _e45 = v_4;
    return _e45;
}

float strokeD(float2 p_3)
{
    float4 _e4 = sim.hand.cut;
    const float2 _e6 = handD(p_3, _e4.xy);
    float4 _e10 = sim.hand.cut;
    float4 _e15 = sim.hand.cut;
    const float2 _e17 = handD(_e10.zw, _e15.xy);
    return length((_e6 - (_e17 * clamp((dot(_e6, _e17) / max(dot(_e17, _e17), 1e-8)), 0.0, 1.0))));
}

bool needleAt(float2 p_4, float margin)
{
    bool local_99 = (bool)0;
    bool local_100 = (bool)0;

    if (IDLE_HAND) {
        return false;
    }
    float _e8 = sim.hand.more.y;
    if ((_e8 > 0.0)) {
        const float _e13 = strokeD(p_4);
        local_99 = (_e13 < margin);
    } else {
        local_99 = false;
    }
    bool _e16 = local_99;
    if (_e16) {
        return true;
    }
    float4 _e21 = sim.hand.needle;
    if (any((_e21.zw != (0.0).xx))) {
        float4 _e32 = sim.hand.needle;
        const float2 _e34 = handD(p_4, _e32.xy);
        local_100 = (length(_e34) < margin);
    } else {
        local_100 = false;
    }
    bool _e38 = local_100;
    return _e38;
}

float2 dropFlow(float2 p_5)
{
    float2 v_5 = (0.0).xx;
    uint k_6 = 0u;
    bool local_101 = (bool)0;
    bool local_102 = (bool)0;
    float2 d_4 = (float2)0;

    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e91 = k_6;
            k_6 = (_e91 + 1u);
        }
        loop_init_2 = false;
        uint _e6 = k_6;
        if ((_e6 < 4u)) {
        } else {
            break;
        }
        {
            uint _e11 = k_6;
            float4 dr = sim.drops[_e11];
            float _e16 = sim.time;
            float age = (_e16 - dr.z);
            if ((dr.w > 0.0)) {
                local_101 = (age > 0.0);
            } else {
                local_101 = false;
            }
            bool _e27 = local_101;
            if (_e27) {
                local_102 = (age < 5.0);
            } else {
                local_102 = false;
            }
            bool _e33 = local_102;
            if (_e33) {
                d_4 = (p_5 - dr.xy);
                float2 _e37 = d_4;
                float2 _e40 = sim.world;
                float2 _e41 = d_4;
                float2 _e44 = sim.world;
                d_4 = (_e37 - (_e40 * round((_e41 / _e44))));
                float2 _e49 = d_4;
                float r_1 = length(_e49);
                float x_8 = ((r_1 - (age * 7.0)) / 2.5);
                float _e59 = sim.world.x;
                float _e63 = sim.world.y;
                float fade = (1.0 - smoothstep(0.3, 0.45, (r_1 / min(_e59, _e63))));
                float2 _e71 = v_5;
                float2 _e72 = d_4;
                v_5 = (_e71 + ((_e72 / (max(r_1, 0.001)).xx) * (((dr.w * exp((-(x_8) * x_8))) * (1.0 - (age / 5.0))) * fade)));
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

float2 openFlow(float2 p_6)
{
    float2 v_6 = (0.0).xx;
    float wph[4] = (float[4])0;
    uint k_7 = 0u;

    float _e6 = sim.wph0_;
    float _e9 = sim.wph1_;
    float _e12 = sim.wph2_;
    float _e15 = sim.wph3_;
    wph = Constructarray4_float_(_e6, _e9, _e12, _e15);
    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_3 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_3) {
            uint _e61 = k_7;
            k_7 = (_e61 + 1u);
        }
        loop_init_3 = false;
        uint _e20 = k_7;
        if ((_e20 < 4u)) {
        } else {
            break;
        }
        {
            uint _e25 = k_7;
            float4 w_3 = sim.waves[_e25];
            float _e38 = sim.time;
            uint _e41 = k_7;
            float _e43 = wph[min(uint(_e41), 3u)];
            float ph = ((((w_3.x * p_6.x) + (w_3.y * p_6.y)) + (w_3.z * _e38)) + _e43);
            float2 _e45 = v_6;
            v_6 = (_e45 + (float2(w_3.y, -(w_3.x)) * ((cos(ph) * w_3.w) / max(length(w_3.xy), 0.0001))));
        }
    }
    float2 _e63 = v_6;
    float _e67 = sim.weather.x;
    const float2 _e69 = dropFlow(p_6);
    const float2 _e75 = wakeFlow(p_6);
    return (((_e63 * _e67) + (IDLE_RAIN ? (0.0).xx : _e69)) + _e75);
}

float2 swayK(float2 k_8)
{
    float2 _e3 = sim.world;
    float2 q_1 = ((6.2831855).xx / _e3);
    return (round((k_8 / q_1)) * q_1);
}

float edgeSway(float2 p_7, float2 n, float2 flow)
{
    float t_3 = sim.time;
    float push = clamp((dot(flow, n) * 0.5), -0.9, 0.9);
    float4 ph_1 = sim.edgePh;
    const float2 _e18 = swayK(float2(0.747, 0.504));
    const float2 _e29 = swayK(float2(-0.252, 0.54600006));
    const float2 _e41 = swayK(float2(0.60899997, -2.0159998));
    float wob = ((sin((dot(p_7, _e18) + ((t_3 * 0.7) + ph_1.x))) * sin((dot(p_7, _e29) - ((t_3 * 0.45) + ph_1.y)))) + (0.5 * sin((dot(p_7, _e41) + ((t_3 * 1.3) + ph_1.z)))));
    return (push + (0.12 * wob));
}

bool iceOn()
{
    bool local_103 = (bool)0;

    if (HEAT_ON) {
        float _e5 = asfloat(thermal.Load(8388608));
        local_103 = (asuint(_e5) != 0u);
    } else {
        local_103 = false;
    }
    bool _e10 = local_103;
    return _e10;
}

bool pondOn()
{
    bool local_104 = (bool)0;
    bool local_105 = (bool)0;
    bool local_106 = (bool)0;

    if (true) {
        local_104 = POND;
    } else {
        local_104 = false;
    }
    bool _e7 = local_104;
    if (_e7) {
        float _e13 = sim.pond.x;
        local_105 = (_e13 < 1.0);
    } else {
        local_105 = false;
    }
    bool _e17 = local_105;
    if (!(_e17)) {
        const bool _e21 = iceOn();
        local_106 = _e21;
    } else {
        local_106 = true;
    }
    bool _e23 = local_106;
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
        float2 n_2 = (pd.yz / (max(gl, 0.0001)).xx);
        float calm = smoothstep(0.0, 1.0, dist);
        float2 _e18 = v_7;
        float2 _e19 = v_7;
        v_7 = (_e18 - (n_2 * (max(dot(_e19, n_2), 0.0) * (1.0 - calm))));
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

uint wrapCell(int x, int y)
{
    uint _e5 = sim.grid.x;
    int gw = int(_e5);
    uint _e10 = sim.grid.y;
    int gh = int(_e10);
    uint _e19 = sim.grid.x;
    return ((uint(naga_mod(asint(asuint(naga_mod(y, gh)) + asuint(gh)), gh)) * _e19) + uint(naga_mod(asint(asuint(naga_mod(x, gw)) + asuint(gw)), gw)));
}

float blockCell(uint block, int x_1, int y_1)
{
    const uint _e6 = wrapCell(x_1, y_1);
    float _e9 = asfloat(thermal.Load(((block * MAX_CELLS) + _e6)*4));
    return _e9;
}

float3 smoothField(uint block_1, int2 i_4, float2 t_1)
{
    float v_8[16] = (float[16])0;
    int y_2 = int(0);
    int x_2 = (int)0;

    uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
    bool loop_init_4 = true;
    while(true) {
        if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
        loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
        if (!loop_init_4) {
            int _e35 = y_2;
            y_2 = asint(asuint(_e35) + asuint(int(1)));
        }
        loop_init_4 = false;
        int _e6 = y_2;
        if ((_e6 < int(4))) {
        } else {
            break;
        }
        {
            x_2 = int(0);
            uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
            bool loop_init_5 = true;
            while(true) {
                if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
                loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
                if (!loop_init_5) {
                    int _e32 = x_2;
                    x_2 = asint(asuint(_e32) + asuint(int(1)));
                }
                loop_init_5 = false;
                int _e11 = x_2;
                if ((_e11 < int(4))) {
                } else {
                    break;
                }
                {
                    int _e14 = y_2;
                    int _e17 = x_2;
                    int _e23 = x_2;
                    int _e28 = y_2;
                    const float _e30 = blockCell(block_1, asint(asuint(asint(asuint(i_4.x) - asuint(int(1)))) + asuint(_e23)), asint(asuint(asint(asuint(i_4.y) - asuint(int(1)))) + asuint(_e28)));
                    v_8[min(uint(asint(asuint(asint(asuint(_e14) * asuint(int(4)))) + asuint(_e17))), 15u)] = _e30;
                }
            }
        }
    }
    float _e38 = v_8[5];
    float _e40 = v_8[6];
    float _e44 = v_8[9];
    float _e46 = v_8[10];
    float val = lerp(lerp(_e38, _e40, t_1.x), lerp(_e44, _e46, t_1.x), t_1.y);
    float _e52 = v_8[6];
    float _e54 = v_8[4];
    float _e57 = v_8[7];
    float _e59 = v_8[5];
    float _e64 = v_8[10];
    float _e66 = v_8[8];
    float _e69 = v_8[11];
    float _e71 = v_8[9];
    float gx = (lerp(lerp((_e52 - _e54), (_e57 - _e59), t_1.x), lerp((_e64 - _e66), (_e69 - _e71), t_1.x), t_1.y) * 0.5);
    float _e80 = v_8[9];
    float _e82 = v_8[1];
    float _e85 = v_8[10];
    float _e87 = v_8[2];
    float _e92 = v_8[13];
    float _e94 = v_8[5];
    float _e97 = v_8[14];
    float _e99 = v_8[6];
    float gy = (lerp(lerp((_e80 - _e82), (_e85 - _e87), t_1.x), lerp((_e92 - _e94), (_e97 - _e99), t_1.x), t_1.y) * 0.5);
    return float3(val, gx, gy);
}

float shoreDist(float3 pd_1)
{
    return (pd_1.x / max(length(pd_1.yz), 0.0001));
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

float3 pondWith(float2 p_8, float2 open_1)
{
    float3 e = float3(1.0, 0.0, 0.0);
    bool local_107 = (bool)0;

    const bool _e7 = pondOn();
    if (!(_e7)) {
        float3 _e9 = e;
        return _e9;
    }
    float2 u = (p_8 - (0.5).xx);
    int2 i_8 = naga_f2i32(floor(u));
    float2 t_4 = (u - floor(u));
    if (true) {
        float _e25 = sim.pond.x;
        local_107 = (_e25 < 1.0);
    } else {
        local_107 = false;
    }
    bool _e29 = local_107;
    if (_e29) {
        const float3 _e31 = smoothField(1u, i_8, t_4);
        float _e35 = sim.pond.x;
        e = float3((_e35 - _e31.x), _e31.yz);
        float gl_1 = length(_e31.yz);
        if ((gl_1 > 1e-5)) {
            float _e45 = e.x;
            const float _e49 = edgeSway(p_8, (_e31.yz / (gl_1).xx), open_1);
            e.x = (_e45 + (_e49 * gl_1));
        }
    }
    const bool _e52 = iceOn();
    if (_e52) {
        const float3 _e54 = smoothField(3u, i_8, t_4);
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

float2 flowAt(float2 p_9)
{
    const float2 _e1 = openFlow(p_9);
    const float3 _e2 = pondWith(p_9, _e1);
    const float2 _e3 = flowWith(_e1, _e2);
    return _e3;
}

float heatCell(int x_3, int y_3)
{
    uint _e5 = sim.grid.x;
    int gw_1 = int(_e5);
    uint _e10 = sim.grid.y;
    int gh_1 = int(_e10);
    uint _e20 = sim.grid.x;
    float _e28 = asfloat(thermal.Load(((uint(naga_mod(asint(asuint(naga_mod(y_3, gh_1)) + asuint(gh_1)), gh_1)) * _e20) + uint(naga_mod(asint(asuint(naga_mod(x_3, gw_1)) + asuint(gw_1)), gw_1)))*4));
    return _e28;
}

float3 heatSample(float2 p_10)
{
    if (false) {
        return float3(16.0, 0.0, 0.0);
    }
    float2 u_1 = (p_10 - (0.5).xx);
    int2 i_9 = naga_f2i32(floor(u_1));
    float2 t_5 = (u_1 - floor(u_1));
    const float _e15 = heatCell(i_9.x, i_9.y);
    const float _e20 = heatCell(asint(asuint(i_9.x) + asuint(int(1))), i_9.y);
    const float _e25 = heatCell(i_9.x, asint(asuint(i_9.y) + asuint(int(1))));
    const float _e32 = heatCell(asint(asuint(i_9.x) + asuint(int(1))), asint(asuint(i_9.y) + asuint(int(1))));
    return float3(lerp(lerp(_e15, _e20, t_5.x), lerp(_e25, _e32, t_5.x), t_5.y), lerp((_e20 - _e15), (_e32 - _e25), t_5.y), lerp((_e25 - _e15), (_e32 - _e20), t_5.x));
}

Thermal cellThermal(Genome g_5, float t_2)
{
    if (false) {
        const Thermal thermal_2 = ConstructThermal(1.0, 0.0, 0.0, false);
        return thermal_2;
    }
    const Thermal _e12 = thermalState(g_5, t_2, 0.25, 1.25, 0.5, 0.6);
    const Thermal thermal_3 = _e12;
    return thermal_3;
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

uint keepBond(uint i_5, uint j_1, Particle p_11)
{
    bool local_108 = (bool)0;
    bool local_109 = (bool)0;
    bool local_110 = (bool)0;
    float2 d_5 = (float2)0;

    uint _e5 = sim.count;
    if (!((j_1 >= _e5))) {
        local_108 = (j_1 == i_5);
    } else {
        local_108 = true;
    }
    bool _e12 = local_108;
    if (_e12) {
        return NONE;
    }
    Particle q_2 = ConstructParticle(asfloat(sortedFull.Load2(j_1*40+0)), asfloat(sortedFull.Load2(j_1*40+8)), asuint(sortedFull.Load(j_1*40+16)), asfloat(sortedFull.Load(j_1*40+20)), asfloat(sortedFull.Load(j_1*40+24)), asuint(sortedFull.Load(j_1*40+28)), asuint(sortedFull.Load(j_1*40+32)), asuint(sortedFull.Load(j_1*40+36)));
    if ((q_2.kind != p_11.kind)) {
        return NONE;
    }
    if (((q_2.info & 15u) == CYST)) {
        return NONE;
    }
    if (((q_2.info & JELLY_TORN) != 0u)) {
        const uint _e35 = genOf(q_2.info);
        local_109 = (_e35 < 20u);
    } else {
        local_109 = false;
    }
    bool _e39 = local_109;
    if (_e39) {
        uint _e47 = asuint(genomes.Load(0+48+q_2.kind*224));
        local_110 = (_e47 < 2147483648u);
    } else {
        local_110 = false;
    }
    bool _e51 = local_110;
    if (_e51) {
        return NONE;
    }
    d_5 = (q_2.pos - p_11.pos);
    float2 _e57 = d_5;
    float2 _e60 = sim.world;
    float2 _e61 = d_5;
    float2 _e64 = sim.world;
    d_5 = (_e57 - (_e60 * round((_e61 / _e64))));
    float2 _e69 = d_5;
    float2 _e70 = d_5;
    if ((dot(_e69, _e70) > 0.275625)) {
        return NONE;
    }
    float2 _e76 = d_5;
    const bool _e77 = cutAcross(p_11.pos, _e76);
    if (_e77) {
        return NONE;
    }
    return j_1;
}

bool joinable(uint i_6, uint j_2, uint k1_, uint k2_)
{
    bool local_111 = (bool)0;
    bool local_112 = (bool)0;
    uint k_9 = 0u;
    bool local_113 = (bool)0;
    bool local_114 = (bool)0;
    bool free = true;
    bool linked = false;
    uint k_10 = 0u;
    uint q = (uint)0;
    bool local_115 = (bool)0;
    bool local_116 = (bool)0;
    bool mine = (bool)0;
    uint m = (uint)0;
    bool local_117 = (bool)0;
    bool local_118 = (bool)0;

    const uint2 _e4 = bondsOf(j_2);
    const uint _e6 = backOf(j_2, 0u);
    if ((_e6 >= BACK)) {
        local_111 = (_e4.x != i_6);
    } else {
        local_111 = false;
    }
    bool _e14 = local_111;
    if (_e14) {
        local_112 = (_e4.y != i_6);
    } else {
        local_112 = false;
    }
    bool _e20 = local_112;
    if (_e20) {
        return false;
    }
    const uint _e22 = backN(i_6);
    uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
    bool loop_init_6 = true;
    while(true) {
        if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
        loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
        if (!loop_init_6) {
            uint _e34 = k_9;
            k_9 = (_e34 + 1u);
        }
        loop_init_6 = false;
        uint _e25 = k_9;
        if ((_e25 < _e22)) {
        } else {
            break;
        }
        {
            uint _e28 = k_9;
            const uint _e30 = backOf(i_6, (1u + _e28));
            if ((_e30 == j_2)) {
                return false;
            }
        }
    }
    if ((k1_ == NONE)) {
        local_113 = (k2_ == NONE);
    } else {
        local_113 = false;
    }
    bool _e43 = local_113;
    if (_e43) {
        local_114 = (_e22 == 0u);
    } else {
        local_114 = false;
    }
    bool alone = local_114;
    const uint _e50 = backN(j_2);
    uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
    bool loop_init_7 = true;
    while(true) {
        if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
        loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
        if (!loop_init_7) {
            uint _e122 = k_10;
            k_10 = (_e122 + 1u);
        }
        loop_init_7 = false;
        uint _e57 = k_10;
        if ((_e57 < (2u + _e50))) {
        } else {
            break;
        }
        {
            uint _e61 = k_10;
            const uint _e66 = backOf(j_2, (max(_e61, 2u) - 1u));
            q = _e66;
            uint _e68 = k_10;
            if ((_e68 < 2u)) {
                uint _e71 = k_10;
                q = _e4[min(uint(_e71), 1u)];
            }
            uint _e73 = q;
            uint _e76 = sim.count;
            if ((_e73 < _e76)) {
                uint _e80 = q;
                local_115 = (_e80 != j_2);
            } else {
                local_115 = false;
            }
            bool _e83 = local_115;
            if (_e83) {
                free = false;
                uint _e85 = q;
                if (!((_e85 == k1_))) {
                    uint _e90 = q;
                    local_116 = (_e90 == k2_);
                } else {
                    local_116 = true;
                }
                bool _e93 = local_116;
                mine = _e93;
                m = 0u;
                uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
                bool loop_init_8 = true;
                while(true) {
                    if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
                    loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
                    if (!loop_init_8) {
                        uint _e112 = m;
                        m = (_e112 + 1u);
                    }
                    loop_init_8 = false;
                    uint _e97 = m;
                    if ((_e97 < _e22)) {
                    } else {
                        break;
                    }
                    {
                        bool _e99 = mine;
                        if (!(_e99)) {
                            uint _e104 = m;
                            const uint _e106 = backOf(i_6, (1u + _e104));
                            uint _e107 = q;
                            local_117 = (_e106 == _e107);
                        } else {
                            local_117 = true;
                        }
                        bool _e110 = local_117;
                        mine = _e110;
                    }
                }
                bool _e114 = linked;
                if (!(_e114)) {
                    bool _e118 = mine;
                    local_118 = _e118;
                } else {
                    local_118 = true;
                }
                bool _e120 = local_118;
                linked = _e120;
            }
        }
    }
    bool _e124 = linked;
    bool _e125 = free;
    return (alone ? _e125 : _e124);
}

Heading ConstructHeading(float2 arg0, bool arg1, uint arg2) {
    Heading ret = (Heading)0;
    ret.dir = arg0;
    ret.ok = arg1;
    ret.by = arg2;
    return ret;
}

Heading headingOf(uint m_1, Grow gr_3)
{
    bool local_119 = (bool)0;
    bool local_120 = (bool)0;
    float2 d_6 = (float2)0;
    bool local_121 = (bool)0;
    uint best = NONE;
    uint bestId = NONE;
    uint k_11 = 0u;
    bool local_122 = (bool)0;
    bool local_123 = (bool)0;
    float2 d_7 = (float2)0;

    Particle pm = ConstructParticle(asfloat(sortedFull.Load2(m_1*40+0)), asfloat(sortedFull.Load2(m_1*40+8)), asuint(sortedFull.Load(m_1*40+16)), asfloat(sortedFull.Load(m_1*40+20)), asfloat(sortedFull.Load(m_1*40+24)), asuint(sortedFull.Load(m_1*40+28)), asuint(sortedFull.Load(m_1*40+32)), asuint(sortedFull.Load(m_1*40+36)));
    const uint2 _e5 = bondsOf(m_1);
    uint gm = _e5.x;
    uint _e9 = sim.count;
    if ((gm < _e9)) {
        local_119 = (gm != m_1);
    } else {
        local_119 = false;
    }
    bool _e15 = local_119;
    if (_e15) {
        uint _e21 = asuint(sortedFull.Load(16+gm*40));
        local_120 = (_e21 == pm.kind);
    } else {
        local_120 = false;
    }
    bool _e25 = local_120;
    if (_e25) {
        float2 _e30 = asfloat(sortedFull.Load2(0+gm*40));
        d_6 = (pm.pos - _e30);
        float2 _e33 = d_6;
        float2 _e36 = sim.world;
        float2 _e37 = d_6;
        float2 _e40 = sim.world;
        d_6 = (_e33 - (_e36 * round((_e37 / _e40))));
        float2 _e45 = d_6;
        float l = length(_e45);
        if ((l > 0.0001)) {
            local_121 = (l < 0.525);
        } else {
            local_121 = false;
        }
        bool _e54 = local_121;
        if (_e54) {
            float2 _e55 = d_6;
            const Heading heading = ConstructHeading((_e55 / (l).xx), true, NONE);
            return heading;
        }
    }
    uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
    bool loop_init_9 = true;
    while(true) {
        if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
        loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
        if (!loop_init_9) {
            uint _e103 = k_11;
            k_11 = (_e103 + 1u);
        }
        loop_init_9 = false;
        uint _e67 = k_11;
        const uint _e68 = backN(m_1);
        if ((_e67 < _e68)) {
        } else {
            break;
        }
        {
            uint _e71 = k_11;
            const uint _e73 = backOf(m_1, (1u + _e71));
            uint _e76 = sim.count;
            if ((_e73 < _e76)) {
                uint _e83 = asuint(sortedFull.Load(16+_e73*40));
                local_122 = (_e83 == pm.kind);
            } else {
                local_122 = false;
            }
            bool _e87 = local_122;
            if (_e87) {
                uint _e93 = asuint(sortedFull.Load(28+_e73*40));
                uint _e94 = bestId;
                local_123 = (_e93 < _e94);
            } else {
                local_123 = false;
            }
            bool _e97 = local_123;
            if (_e97) {
                best = _e73;
                uint _e101 = asuint(sortedFull.Load(28+_e73*40));
                bestId = _e101;
            }
        }
    }
    uint _e105 = best;
    if ((_e105 == NONE)) {
        const Heading heading_1 = ConstructHeading(float2(1.0, 0.0), false, 4294967295u);
        return heading_1;
    }
    uint _e115 = best;
    Particle q_3 = ConstructParticle(asfloat(sortedFull.Load2(_e115*40+0)), asfloat(sortedFull.Load2(_e115*40+8)), asuint(sortedFull.Load(_e115*40+16)), asfloat(sortedFull.Load(_e115*40+20)), asfloat(sortedFull.Load(_e115*40+24)), asuint(sortedFull.Load(_e115*40+28)), asuint(sortedFull.Load(_e115*40+32)), asuint(sortedFull.Load(_e115*40+36)));
    d_7 = (q_3.pos - pm.pos);
    float2 _e122 = d_7;
    float2 _e125 = sim.world;
    float2 _e126 = d_7;
    float2 _e129 = sim.world;
    d_7 = (_e122 - (_e125 * round((_e126 / _e129))));
    float2 _e134 = d_7;
    float2 _e135 = d_7;
    const uint _e142 = turnOf(q_3.info);
    const uint _e144 = genOf(q_3.info);
    const float _e145 = turnAngle(gr_3, _e142, _e144);
    const float2 _e147 = rot2_((_e134 / (max(length(_e135), 0.0001)).xx), -(_e145));
    uint _e149 = best;
    const Heading heading_2 = ConstructHeading(_e147, true, _e149);
    return heading_2;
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

bool treeCellAt(uint x_4)
{
    bool local_124 = (bool)0;
    bool local_125 = (bool)0;

    Particle q_4 = ConstructParticle(asfloat(sortedFull.Load2(x_4*40+0)), asfloat(sortedFull.Load2(x_4*40+8)), asuint(sortedFull.Load(x_4*40+16)), asfloat(sortedFull.Load(x_4*40+20)), asfloat(sortedFull.Load(x_4*40+24)), asuint(sortedFull.Load(x_4*40+28)), asuint(sortedFull.Load(x_4*40+32)), asuint(sortedFull.Load(x_4*40+36)));
    Genome g_7 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(q_4.kind*224+0+0)), asuint(genomes.Load4(q_4.kind*224+0+16)), asuint(genomes.Load4(q_4.kind*224+0+32))), asuint(genomes.Load4(q_4.kind*224+48)), asfloat(genomes.Load(q_4.kind*224+64)), asfloat(genomes.Load(q_4.kind*224+68)), asfloat(genomes.Load(q_4.kind*224+72)), asfloat(genomes.Load(q_4.kind*224+76)), asfloat(genomes.Load(q_4.kind*224+80)), asfloat(genomes.Load(q_4.kind*224+84)), asfloat(genomes.Load(q_4.kind*224+88)), asfloat(genomes.Load(q_4.kind*224+92)), asfloat(genomes.Load(q_4.kind*224+96)), asfloat(genomes.Load(q_4.kind*224+100)), asfloat(genomes.Load(q_4.kind*224+104)), asfloat(genomes.Load(q_4.kind*224+108)), asfloat(genomes.Load(q_4.kind*224+112)), asfloat(genomes.Load(q_4.kind*224+116)), asfloat(genomes.Load(q_4.kind*224+120)), asfloat(genomes.Load(q_4.kind*224+124)), asfloat(genomes.Load(q_4.kind*224+128)), asfloat(genomes.Load(q_4.kind*224+132)), asfloat(genomes.Load(q_4.kind*224+136)), asfloat(genomes.Load(q_4.kind*224+140)), asfloat(genomes.Load(q_4.kind*224+144)), asfloat(genomes.Load(q_4.kind*224+148)), asfloat(genomes.Load(q_4.kind*224+152)), asuint(genomes.Load(q_4.kind*224+156)), asuint(genomes.Load(q_4.kind*224+160)), asuint(genomes.Load(q_4.kind*224+164)), asfloat(genomes.Load(q_4.kind*224+168)), asuint(genomes.Load(q_4.kind*224+172)), asfloat(genomes.Load(q_4.kind*224+176)), asfloat(genomes.Load(q_4.kind*224+180)), asfloat(genomes.Load(q_4.kind*224+184)), asfloat(genomes.Load(q_4.kind*224+188)), asfloat(genomes.Load4(q_4.kind*224+192)), asfloat(genomes.Load4(q_4.kind*224+208)));
    if ((g_7.adhesion > 0.15)) {
        if (!((g_7.dev.x >= 2147483648u))) {
            const bool _e21 = tailCell(g_7, q_4.info);
            local_125 = _e21;
        } else {
            local_125 = true;
        }
        bool _e23 = local_125;
        local_124 = _e23;
    } else {
        local_124 = false;
    }
    bool _e25 = local_124;
    return _e25;
}

uint tailLen(Genome g_6)
{
    return (3u + naga_f2u32((g_6.tail.y * 13.0)));
}

float4 pushedF(float4 v_9, float4 x_5, bool4 gt)
{
    return (gt ? (bool4(false, gt.x, gt.y, gt.z) ? v_9.xxyz : x_5) : v_9);
}

uint4 pushedU(uint4 v_10, uint4 x_6, bool4 gt_1)
{
    return (gt_1 ? (bool4(false, gt_1.x, gt_1.y, gt_1.z) ? v_10.xxyz : x_6) : v_10);
}

void handCut(uint i_7, uint2 kept, float2 at_1)
{
    uint n_1 = 0u;
    uint k_12 = 0u;
    bool local_126 = (bool)0;
    bool local_127 = (bool)0;
    bool local_128 = (bool)0;
    bool local_129 = (bool)0;
    bool local_130 = (bool)0;

    uint2 loop_bound_10 = uint2(4294967295u, 4294967295u);
    bool loop_init_10 = true;
    while(true) {
        if (all(loop_bound_10 == uint2(0u, 0u))) { break; }
        loop_bound_10 -= uint2(loop_bound_10.y == 0u, 1u);
        if (!loop_init_10) {
            uint _e58 = k_12;
            k_12 = (_e58 + 1u);
        }
        loop_init_10 = false;
        uint _e7 = k_12;
        if ((_e7 < 2u)) {
        } else {
            break;
        }
        {
            uint _e10 = k_12;
            uint j_3 = kept[min(uint(_e10), 1u)];
            uint _e14 = sim.count;
            if ((j_3 < _e14)) {
                local_126 = (j_3 != i_7);
            } else {
                local_126 = false;
            }
            bool _e20 = local_126;
            if (_e20) {
                uint _e23 = k_12;
                if (!((_e23 == 0u))) {
                    local_128 = (j_3 != kept.x);
                } else {
                    local_128 = true;
                }
                bool _e32 = local_128;
                local_127 = _e32;
            } else {
                local_127 = false;
            }
            bool _e34 = local_127;
            if (_e34) {
                const float _e37 = strokeD(at_1);
                if (!((_e37 < 0.32))) {
                    float2 _e46 = asfloat(sortedFull.Load2(0+j_3*40));
                    const float _e47 = strokeD(_e46);
                    local_130 = (_e47 < 0.32);
                } else {
                    local_130 = true;
                }
                bool _e51 = local_130;
                local_129 = _e51;
            } else {
                local_129 = false;
            }
            bool _e53 = local_129;
            if (_e53) {
                uint _e55 = n_1;
                n_1 = (_e55 + 1u);
            }
        }
    }
    uint _e60 = n_1;
    if ((_e60 > 0u)) {
        const uint _e64 = handAt();
        uint _e68 = n_1;
        uint _e69; ledger.InterlockedAdd((_e64 + H_CUTS)*4, _e68, _e69);
        return;
    } else {
        return;
    }
}

int naga_div(int lhs, int rhs) {
    return lhs / (((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs);
}

float ZeroValuefloat() {
    return (float)0;
}

Lite ConstructLite(float2 arg0, uint arg1, uint arg2, uint arg3, uint arg4, uint arg5, uint arg6) {
    Lite ret = (Lite)0;
    ret.pos = arg0;
    ret.kr = arg1;
    ret.col = arg2;
    ret.vel = arg3;
    ret.s0_ = arg4;
    ret.s1_ = arg5;
    ret.pad = arg6;
    return ret;
}

[numthreads(128, 1, 1)]
void senseMain(uint3 gid : SV_DispatchThreadID)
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
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;
    bool local_22 = (bool)0;
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;
    bool local_26 = (bool)0;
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
    uint have = 0u;
    uint k = 0u;
    bool local_27 = (bool)0;
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;
    float2 selfVel = (float2)0;
    float totL = 0.0;
    float totM = 0.0;
    uint allL = 0u;
    uint allM = 0u;
    int c9_ = int(0);
    float st = (float)0;
    float at = (float)0;
    int k_1 = int(0);
    float2 d = (float2)0;
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;
    bool local_32 = (bool)0;
    bool local_33 = (bool)0;
    bool local_34 = (bool)0;
    float bk = (float)0;
    float invBk = (float)0;
    float invOMk = (float)0;
    float sigK = (float)0;
    bool local_35 = (bool)0;
    bool local_36 = (bool)0;
    bool local_37 = (bool)0;
    bool local_38 = (bool)0;
    bool join = (bool)0;
    float fr = (float)0;
    float dfr = (float)0;
    float pull = (float)0;
    bool local_39 = (bool)0;
    bool local_40 = (bool)0;
    bool local_41 = (bool)0;
    bool local_42 = (bool)0;
    bool local_43 = (bool)0;
    bool local_44 = (bool)0;
    bool local_45 = (bool)0;
    bool local_46 = (bool)0;
    bool local_47 = (bool)0;
    bool local_48 = (bool)0;
    bool local_49 = (bool)0;
    bool local_50 = (bool)0;
    bool local_51 = (bool)0;
    bool local_52 = (bool)0;
    bool local_53 = (bool)0;
    bool local_54 = (bool)0;
    bool local_55 = (bool)0;
    bool local_56 = (bool)0;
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
    int k_2 = int(0);
    float2 d_1 = (float2)0;
    bool local_72 = (bool)0;
    float fr_1 = (float)0;
    float pull_1 = (float)0;
    bool local_73 = (bool)0;
    bool local_74 = (bool)0;
    bool local_75 = (bool)0;
    bool local_76 = (bool)0;
    float rc = (float)0;
    bool local_77 = (bool)0;
    bool local_78 = (bool)0;
    bool local_79 = (bool)0;
    bool local_80 = (bool)0;
    bool local_81 = (bool)0;
    bool local_82 = (bool)0;
    bool local_83 = (bool)0;
    bool local_84 = (bool)0;
    bool local_85 = (bool)0;
    bool local_86 = (bool)0;
    bool local_87 = (bool)0;

    uint i_10 = asuint(livingList.Load(gid.x*4));
    if ((i_10 == NONE)) {
        return;
    }
    uint _e10 = asuint(sortedFull.Load(36+i_10*40));
    if (((_e10 & 15u) == CYST)) {
        return;
    }
    Particle p_12 = ConstructParticle(asfloat(sortedFull.Load2(i_10*40+0)), asfloat(sortedFull.Load2(i_10*40+8)), asuint(sortedFull.Load(i_10*40+16)), asfloat(sortedFull.Load(i_10*40+20)), asfloat(sortedFull.Load(i_10*40+24)), asuint(sortedFull.Load(i_10*40+28)), asuint(sortedFull.Load(i_10*40+32)), asuint(sortedFull.Load(i_10*40+36)));
    const uint _e22 = roleOf(p_12.info);
    uint4 sg = asuint(genomes.Load4(_e22*16+0+p_12.kind*224));
    const float _e28 = sdot(sg.x, sg.x);
    const float _e31 = sdot(sg.y, sg.y);
    float myNorm = (_e28 + _e31);
    float2 world = sim.world;
    float2 invWorld = ((1.0).xx / world);
    uint _e42 = sim.grid.x;
    int gw_2 = int(_e42);
    uint _e47 = sim.grid.y;
    int gh_2 = int(_e47);
    int2 cc = clamp(naga_f2i32(floor(p_12.pos)), (int(0)).xx, int2(asint(asuint(gw_2) - asuint(int(1))), asint(asuint(gh_2) - asuint(int(1)))));
    float R_1 = asfloat(genomes.Load(64+p_12.kind*224));
    float R2_ = (R_1 * R_1);
    float invR = (1.0 / R_1);
    float beta = asfloat(genomes.Load(68+p_12.kind*224));
    float invBeta = (1.0 / beta);
    float invOM = (1.0 / (1.0 - beta));
    float _e74 = asfloat(genomes.Load(152+p_12.kind*224));
    float _e78 = asfloat(genomes.Load(152+p_12.kind*224));
    float eatEff = ((1.0 - _e74) * (1.0 - _e78));
    float _e83 = asfloat(genomes.Load(176+p_12.kind*224));
    if ((_e83 > 0.15)) {
        if (((p_12.info & JELLY_TORN) != 0u)) {
            const uint _e96 = genOf(p_12.info);
            local_1 = (_e96 < 20u);
        } else {
            local_1 = false;
        }
        bool _e100 = local_1;
        if (_e100) {
            uint _e105 = asuint(genomes.Load(0+48+p_12.kind*224));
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
        uint _e127 = sim.ticks;
        local_3 = (_e127 > 1u);
    } else {
        local_3 = false;
    }
    bool coarse = local_3;
    if (bonding) {
        const uint2 _e175 = bondsOf(i_10);
        const uint _e177 = keepBond(i_10, _e175.x, p_12);
        n1_ = _e177;
        const uint _e179 = keepBond(i_10, _e175.y, p_12);
        n2_ = _e179;
        float _e184 = sim.hand.more.y;
        if ((_e184 > 0.0)) {
            handCut(i_10, _e175, p_12.pos);
        }
        if (DIAG) {
            uint _e189 = n1_;
            if ((_e189 == NONE)) {
                uint _e197 = sim.count;
                local_4 = (_e175.x < _e197);
            } else {
                local_4 = false;
            }
            bool _e200 = local_4;
            if (_e200) {
                local_5 = (_e175.x != i_10);
            } else {
                local_5 = false;
            }
            bool _e206 = local_5;
            if (_e206) {
                uint _e213 = asuint(sortedFull.Load(16+_e175.x*40));
                local_6 = (_e213 == p_12.kind);
            } else {
                local_6 = false;
            }
            bool _e217 = local_6;
            if (_e217) {
                uint _e218 = torn;
                torn = (_e218 + 1u);
            }
            uint _e221 = n2_;
            if ((_e221 == NONE)) {
                uint _e229 = sim.count;
                local_7 = (_e175.y < _e229);
            } else {
                local_7 = false;
            }
            bool _e232 = local_7;
            if (_e232) {
                local_8 = (_e175.y != i_10);
            } else {
                local_8 = false;
            }
            bool _e238 = local_8;
            if (_e238) {
                local_9 = (_e175.y != _e175.x);
            } else {
                local_9 = false;
            }
            bool _e245 = local_9;
            if (_e245) {
                uint _e252 = asuint(sortedFull.Load(16+_e175.y*40));
                local_10 = (_e252 == p_12.kind);
            } else {
                local_10 = false;
            }
            bool _e256 = local_10;
            if (_e256) {
                uint _e257 = torn;
                torn = (_e257 + 1u);
            }
        }
        uint _e260 = n2_;
        uint _e261 = n1_;
        if ((_e260 == _e261)) {
            n2_ = NONE;
        }
        const bool _e264 = treeCellAt(i_10);
        if (!(_e264)) {
            uint _e266 = n1_;
            if ((_e266 != NONE)) {
                uint _e271 = n1_;
                const bool _e272 = holdsBack(_e271, i_10);
                local_11 = !(_e272);
            } else {
                local_11 = false;
            }
            bool _e275 = local_11;
            if (_e275) {
                n1_ = NONE;
            }
            uint _e277 = n2_;
            if ((_e277 != NONE)) {
                uint _e282 = n2_;
                const bool _e283 = holdsBack(_e282, i_10);
                local_12 = !(_e283);
            } else {
                local_12 = false;
            }
            bool _e286 = local_12;
            if (_e286) {
                n2_ = NONE;
            }
        }
        uint _e288 = n1_;
        if ((_e288 != NONE)) {
            uint _e292 = n1_;
            float2 _e295 = asfloat(sortedFull.Load2(0+_e292*40));
            dn1_ = (_e295 - p_12.pos);
            float2 _e298 = dn1_;
            float2 _e299 = dn1_;
            dn1_ = (_e298 - (world * round((_e299 * invWorld))));
            float2 _e304 = dn1_;
            d1_ = length(_e304);
        }
        uint _e306 = n2_;
        if ((_e306 != NONE)) {
            uint _e310 = n2_;
            float2 _e313 = asfloat(sortedFull.Load2(0+_e310*40));
            dn2_ = (_e313 - p_12.pos);
            float2 _e316 = dn2_;
            float2 _e317 = dn2_;
            dn2_ = (_e316 - (world * round((_e317 * invWorld))));
            float2 _e322 = dn2_;
            d2_ = length(_e322);
        }
    }
    uint _e324 = n1_;
    bool keep1_ = (_e324 != NONE);
    uint _e327 = n2_;
    bool keep2_ = (_e327 != NONE);
    Genome _e330 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_12.kind*224+0+0)), asuint(genomes.Load4(p_12.kind*224+0+16)), asuint(genomes.Load4(p_12.kind*224+0+32))), asuint(genomes.Load4(p_12.kind*224+48)), asfloat(genomes.Load(p_12.kind*224+64)), asfloat(genomes.Load(p_12.kind*224+68)), asfloat(genomes.Load(p_12.kind*224+72)), asfloat(genomes.Load(p_12.kind*224+76)), asfloat(genomes.Load(p_12.kind*224+80)), asfloat(genomes.Load(p_12.kind*224+84)), asfloat(genomes.Load(p_12.kind*224+88)), asfloat(genomes.Load(p_12.kind*224+92)), asfloat(genomes.Load(p_12.kind*224+96)), asfloat(genomes.Load(p_12.kind*224+100)), asfloat(genomes.Load(p_12.kind*224+104)), asfloat(genomes.Load(p_12.kind*224+108)), asfloat(genomes.Load(p_12.kind*224+112)), asfloat(genomes.Load(p_12.kind*224+116)), asfloat(genomes.Load(p_12.kind*224+120)), asfloat(genomes.Load(p_12.kind*224+124)), asfloat(genomes.Load(p_12.kind*224+128)), asfloat(genomes.Load(p_12.kind*224+132)), asfloat(genomes.Load(p_12.kind*224+136)), asfloat(genomes.Load(p_12.kind*224+140)), asfloat(genomes.Load(p_12.kind*224+144)), asfloat(genomes.Load(p_12.kind*224+148)), asfloat(genomes.Load(p_12.kind*224+152)), asuint(genomes.Load(p_12.kind*224+156)), asuint(genomes.Load(p_12.kind*224+160)), asuint(genomes.Load(p_12.kind*224+164)), asfloat(genomes.Load(p_12.kind*224+168)), asuint(genomes.Load(p_12.kind*224+172)), asfloat(genomes.Load(p_12.kind*224+176)), asfloat(genomes.Load(p_12.kind*224+180)), asfloat(genomes.Load(p_12.kind*224+184)), asfloat(genomes.Load(p_12.kind*224+188)), asfloat(genomes.Load4(p_12.kind*224+192)), asfloat(genomes.Load4(p_12.kind*224+208)));
    const Grow _e332 = growAt(_e330, p_12.info);
    if (bonding) {
        local_13 = _e332.tree;
    } else {
        local_13 = false;
    }
    bool tree = local_13;
    if (tree) {
        Genome _e340 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_12.kind*224+0+0)), asuint(genomes.Load4(p_12.kind*224+0+16)), asuint(genomes.Load4(p_12.kind*224+0+32))), asuint(genomes.Load4(p_12.kind*224+48)), asfloat(genomes.Load(p_12.kind*224+64)), asfloat(genomes.Load(p_12.kind*224+68)), asfloat(genomes.Load(p_12.kind*224+72)), asfloat(genomes.Load(p_12.kind*224+76)), asfloat(genomes.Load(p_12.kind*224+80)), asfloat(genomes.Load(p_12.kind*224+84)), asfloat(genomes.Load(p_12.kind*224+88)), asfloat(genomes.Load(p_12.kind*224+92)), asfloat(genomes.Load(p_12.kind*224+96)), asfloat(genomes.Load(p_12.kind*224+100)), asfloat(genomes.Load(p_12.kind*224+104)), asfloat(genomes.Load(p_12.kind*224+108)), asfloat(genomes.Load(p_12.kind*224+112)), asfloat(genomes.Load(p_12.kind*224+116)), asfloat(genomes.Load(p_12.kind*224+120)), asfloat(genomes.Load(p_12.kind*224+124)), asfloat(genomes.Load(p_12.kind*224+128)), asfloat(genomes.Load(p_12.kind*224+132)), asfloat(genomes.Load(p_12.kind*224+136)), asfloat(genomes.Load(p_12.kind*224+140)), asfloat(genomes.Load(p_12.kind*224+144)), asfloat(genomes.Load(p_12.kind*224+148)), asfloat(genomes.Load(p_12.kind*224+152)), asuint(genomes.Load(p_12.kind*224+156)), asuint(genomes.Load(p_12.kind*224+160)), asuint(genomes.Load(p_12.kind*224+164)), asfloat(genomes.Load(p_12.kind*224+168)), asuint(genomes.Load(p_12.kind*224+172)), asfloat(genomes.Load(p_12.kind*224+176)), asfloat(genomes.Load(p_12.kind*224+180)), asfloat(genomes.Load(p_12.kind*224+184)), asfloat(genomes.Load(p_12.kind*224+188)), asfloat(genomes.Load4(p_12.kind*224+192)), asfloat(genomes.Load4(p_12.kind*224+208)));
        const bool _e342 = tailCell(_e340, p_12.info);
        local_14 = _e342;
    } else {
        local_14 = false;
    }
    bool tail = local_14;
    if (bonding) {
        local_15 = !(tree);
    } else {
        local_15 = false;
    }
    bool _e349 = local_15;
    if (_e349) {
        float _e354 = asfloat(genomes.Load(0+208+p_12.kind*224));
        local_16 = (_e354 > 0.0);
    } else {
        local_16 = false;
    }
    bool tails = local_16;
    float _e360 = asfloat(genomes.Load(176+p_12.kind*224));
    float tight = (tree ? 1.0 : clamp(((_e360 - 0.5) / 0.4), 0.0, 1.0));
    Genome _e370 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_12.kind*224+0+0)), asuint(genomes.Load4(p_12.kind*224+0+16)), asuint(genomes.Load4(p_12.kind*224+0+32))), asuint(genomes.Load4(p_12.kind*224+48)), asfloat(genomes.Load(p_12.kind*224+64)), asfloat(genomes.Load(p_12.kind*224+68)), asfloat(genomes.Load(p_12.kind*224+72)), asfloat(genomes.Load(p_12.kind*224+76)), asfloat(genomes.Load(p_12.kind*224+80)), asfloat(genomes.Load(p_12.kind*224+84)), asfloat(genomes.Load(p_12.kind*224+88)), asfloat(genomes.Load(p_12.kind*224+92)), asfloat(genomes.Load(p_12.kind*224+96)), asfloat(genomes.Load(p_12.kind*224+100)), asfloat(genomes.Load(p_12.kind*224+104)), asfloat(genomes.Load(p_12.kind*224+108)), asfloat(genomes.Load(p_12.kind*224+112)), asfloat(genomes.Load(p_12.kind*224+116)), asfloat(genomes.Load(p_12.kind*224+120)), asfloat(genomes.Load(p_12.kind*224+124)), asfloat(genomes.Load(p_12.kind*224+128)), asfloat(genomes.Load(p_12.kind*224+132)), asfloat(genomes.Load(p_12.kind*224+136)), asfloat(genomes.Load(p_12.kind*224+140)), asfloat(genomes.Load(p_12.kind*224+144)), asfloat(genomes.Load(p_12.kind*224+148)), asfloat(genomes.Load(p_12.kind*224+152)), asuint(genomes.Load(p_12.kind*224+156)), asuint(genomes.Load(p_12.kind*224+160)), asuint(genomes.Load(p_12.kind*224+164)), asfloat(genomes.Load(p_12.kind*224+168)), asuint(genomes.Load(p_12.kind*224+172)), asfloat(genomes.Load(p_12.kind*224+176)), asfloat(genomes.Load(p_12.kind*224+180)), asfloat(genomes.Load(p_12.kind*224+184)), asfloat(genomes.Load(p_12.kind*224+188)), asfloat(genomes.Load4(p_12.kind*224+192)), asfloat(genomes.Load4(p_12.kind*224+208)));
    const float _e371 = thermoOf(_e370);
    const float3 _e373 = heatSample(p_12.pos);
    float Tc = (_e373.x + ((4.0 * _e371) * (1.0 + (0.5 * (float(keep1_) + float(keep2_))))));
    Genome _e386 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_12.kind*224+0+0)), asuint(genomes.Load4(p_12.kind*224+0+16)), asuint(genomes.Load4(p_12.kind*224+0+32))), asuint(genomes.Load4(p_12.kind*224+48)), asfloat(genomes.Load(p_12.kind*224+64)), asfloat(genomes.Load(p_12.kind*224+68)), asfloat(genomes.Load(p_12.kind*224+72)), asfloat(genomes.Load(p_12.kind*224+76)), asfloat(genomes.Load(p_12.kind*224+80)), asfloat(genomes.Load(p_12.kind*224+84)), asfloat(genomes.Load(p_12.kind*224+88)), asfloat(genomes.Load(p_12.kind*224+92)), asfloat(genomes.Load(p_12.kind*224+96)), asfloat(genomes.Load(p_12.kind*224+100)), asfloat(genomes.Load(p_12.kind*224+104)), asfloat(genomes.Load(p_12.kind*224+108)), asfloat(genomes.Load(p_12.kind*224+112)), asfloat(genomes.Load(p_12.kind*224+116)), asfloat(genomes.Load(p_12.kind*224+120)), asfloat(genomes.Load(p_12.kind*224+124)), asfloat(genomes.Load(p_12.kind*224+128)), asfloat(genomes.Load(p_12.kind*224+132)), asfloat(genomes.Load(p_12.kind*224+136)), asfloat(genomes.Load(p_12.kind*224+140)), asfloat(genomes.Load(p_12.kind*224+144)), asfloat(genomes.Load(p_12.kind*224+148)), asfloat(genomes.Load(p_12.kind*224+152)), asuint(genomes.Load(p_12.kind*224+156)), asuint(genomes.Load(p_12.kind*224+160)), asuint(genomes.Load(p_12.kind*224+164)), asfloat(genomes.Load(p_12.kind*224+168)), asuint(genomes.Load(p_12.kind*224+172)), asfloat(genomes.Load(p_12.kind*224+176)), asfloat(genomes.Load(p_12.kind*224+180)), asfloat(genomes.Load(p_12.kind*224+184)), asfloat(genomes.Load(p_12.kind*224+188)), asfloat(genomes.Load4(p_12.kind*224+192)), asfloat(genomes.Load4(p_12.kind*224+208)));
    const Thermal _e387 = cellThermal(_e386, Tc);
    float _e389 = asfloat(genomes.Load(124+p_12.kind*224));
    float bodyCost = (1.3 * _e389);
    float _e393 = asfloat(genomes.Load(88+p_12.kind*224));
    float _e396 = asfloat(genomes.Load(80+p_12.kind*224));
    float _e400 = asfloat(genomes.Load(92+p_12.kind*224));
    float _e403 = asfloat(genomes.Load(88+p_12.kind*224));
    float divE = ((_e393 + bodyCost) + max(0.0, (((60.0 * _e396) / _e400) - _e403)));
    if ((p_12.energy < (divE * 1.0))) {
        local_17 = (eatEff > 0.1);
    } else {
        local_17 = false;
    }
    bool _e417 = local_17;
    if (_e417) {
        local_18 = !(_e387.torpid);
    } else {
        local_18 = false;
    }
    bool hungry = local_18;
    float _e425 = asfloat(genomes.Load(104+p_12.kind*224));
    if (!((_e425 > 0.15))) {
        float _e432 = asfloat(genomes.Load(96+p_12.kind*224));
        local_19 = (_e432 > 0.15);
    } else {
        local_19 = true;
    }
    bool _e436 = local_19;
    if (_e436) {
        local_20 = hungry;
    } else {
        local_20 = false;
    }
    bool canHunt = local_20;
    if (!(hungry)) {
        if (coarse) {
            local_22 = (eatEff > 0.1);
        } else {
            local_22 = false;
        }
        bool _e449 = local_22;
        if (_e449) {
            local_23 = !(_e387.torpid);
        } else {
            local_23 = false;
        }
        bool _e455 = local_23;
        local_21 = _e455;
    } else {
        local_21 = true;
    }
    bool seek = local_21;
    if (!(canHunt)) {
        if (seek) {
            float _e464 = asfloat(genomes.Load(104+p_12.kind*224));
            if (!((_e464 > 0.15))) {
                float _e471 = asfloat(genomes.Load(96+p_12.kind*224));
                local_26 = (_e471 > 0.15);
            } else {
                local_26 = true;
            }
            bool _e475 = local_26;
            local_25 = _e475;
        } else {
            local_25 = false;
        }
        bool _e477 = local_25;
        local_24 = _e477;
    } else {
        local_24 = true;
    }
    bool seekHunt = local_24;
    uint _e485 = asuint(sortedLite.Load(8+i_10*32));
    uint walled = (((_e485 & JELLY_PIERCE) != 0u) ? 0u : JELLY_WALL);
    float _e525 = asfloat(genomes.Load(124+p_12.kind*224));
    float myR = ((0.085 * _e525) * (1.0 - (0.12 * float(_e22))));
    uint _e544 = sim.frame;
    uint _e549 = sim.seed;
    const uint _e551 = pcg(((_e544 * 747796405u) + _e549));
    const uint _e553 = pcg((p_12.id ^ _e551));
    s = _e553;
    float _e569 = asfloat(genomes.Load(124+p_12.kind*224));
    float budGap = ((0.0765 * _e569) * (2.0 - (0.24 * float(_e22))));
    if (tree) {
        uint2 loop_bound_11 = uint2(4294967295u, 4294967295u);
        bool loop_init_11 = true;
        while(true) {
            if (all(loop_bound_11 == uint2(0u, 0u))) { break; }
            loop_bound_11 -= uint2(loop_bound_11.y == 0u, 1u);
            if (!loop_init_11) {
                uint _e613 = k;
                k = (_e613 + 1u);
            }
            loop_init_11 = false;
            uint _e582 = k;
            const uint _e583 = backN(i_10);
            if ((_e582 < _e583)) {
            } else {
                break;
            }
            {
                uint _e586 = k;
                const uint _e588 = backOf(i_10, (1u + _e586));
                uint _e591 = sim.count;
                if ((_e588 < _e591)) {
                    uint _e598 = asuint(sortedFull.Load(16+_e588*40));
                    local_27 = (_e598 == p_12.kind);
                } else {
                    local_27 = false;
                }
                bool _e602 = local_27;
                if (_e602) {
                    uint _e603 = have;
                    uint _e608 = asuint(sortedFull.Load(36+_e588*40));
                    const uint _e609 = turnOf(_e608);
                    have = (_e603 | (1u << _e609));
                }
            }
        }
        uint _e615 = have;
        hasKid = (_e615 != 0u);
        const uint _e619 = genOf(p_12.info);
        const uint _e621 = orderOf(p_12.info);
        const uint _e622 = growWants(_e332, _e619, _e621);
        if (tail) {
            const uint _e627 = genOf(p_12.info);
            Genome _e630 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_12.kind*224+0+0)), asuint(genomes.Load4(p_12.kind*224+0+16)), asuint(genomes.Load4(p_12.kind*224+0+32))), asuint(genomes.Load4(p_12.kind*224+48)), asfloat(genomes.Load(p_12.kind*224+64)), asfloat(genomes.Load(p_12.kind*224+68)), asfloat(genomes.Load(p_12.kind*224+72)), asfloat(genomes.Load(p_12.kind*224+76)), asfloat(genomes.Load(p_12.kind*224+80)), asfloat(genomes.Load(p_12.kind*224+84)), asfloat(genomes.Load(p_12.kind*224+88)), asfloat(genomes.Load(p_12.kind*224+92)), asfloat(genomes.Load(p_12.kind*224+96)), asfloat(genomes.Load(p_12.kind*224+100)), asfloat(genomes.Load(p_12.kind*224+104)), asfloat(genomes.Load(p_12.kind*224+108)), asfloat(genomes.Load(p_12.kind*224+112)), asfloat(genomes.Load(p_12.kind*224+116)), asfloat(genomes.Load(p_12.kind*224+120)), asfloat(genomes.Load(p_12.kind*224+124)), asfloat(genomes.Load(p_12.kind*224+128)), asfloat(genomes.Load(p_12.kind*224+132)), asfloat(genomes.Load(p_12.kind*224+136)), asfloat(genomes.Load(p_12.kind*224+140)), asfloat(genomes.Load(p_12.kind*224+144)), asfloat(genomes.Load(p_12.kind*224+148)), asfloat(genomes.Load(p_12.kind*224+152)), asuint(genomes.Load(p_12.kind*224+156)), asuint(genomes.Load(p_12.kind*224+160)), asuint(genomes.Load(p_12.kind*224+164)), asfloat(genomes.Load(p_12.kind*224+168)), asuint(genomes.Load(p_12.kind*224+172)), asfloat(genomes.Load(p_12.kind*224+176)), asfloat(genomes.Load(p_12.kind*224+180)), asfloat(genomes.Load(p_12.kind*224+184)), asfloat(genomes.Load(p_12.kind*224+188)), asfloat(genomes.Load4(p_12.kind*224+192)), asfloat(genomes.Load4(p_12.kind*224+208)));
            const uint _e631 = tailLen(_e630);
            local_28 = ((_e627 + 1u) >= _e631);
        } else {
            local_28 = false;
        }
        bool _e634 = local_28;
        uint _e636 = have;
        uint miss = ((_e634 ? 0u : _e622) & ~(_e636));
        if ((miss != 0u)) {
            budTurn = firstbitlow(miss);
            const Heading _e642 = headingOf(i_10, _e332);
            uint _e644 = budTurn;
            const uint _e646 = genOf(p_12.info);
            const float _e649 = turnAngle(_e332, _e644, (_e646 + 1u));
            const float2 _e650 = rot2_(_e642.dir, _e649);
            budAt = (_e650 * budGap);
        }
    }
    if (tails) {
        uint _e654 = n1_;
        local_29 = (_e654 != NONE);
    } else {
        local_29 = false;
    }
    bool _e658 = local_29;
    if (_e658) {
        budTurn = 0u;
        float2 _e660 = dn1_;
        float _e662 = d1_;
        budAt = ((-(_e660) / (max(_e662, 0.0001)).xx) * budGap);
    }
    selfVel = p_12.vel;
    if (coarse) {
        float2 _e670 = selfVel;
        const float2 _e672 = flowAt(p_12.pos);
        float _e674 = asfloat(genomes.Load(140+p_12.kind*224));
        selfVel = (_e670 + (_e672 * _e674));
    }
    float gSize = asfloat(genomes.Load(124+p_12.kind*224));
    float gFlesh = asfloat(genomes.Load(104+p_12.kind*224));
    float gGlint = asfloat(genomes.Load(96+p_12.kind*224));
    float dv = asfloat(genomes.Load(100+p_12.kind*224));
    float gSwim = asfloat(genomes.Load(144+p_12.kind*224));
    float gPhoto = asfloat(genomes.Load(152+p_12.kind*224));
    float2 mid = ((p_12.pos - float2(cc)) - (0.5).xx);
    uint2 loop_bound_12 = uint2(4294967295u, 4294967295u);
    bool loop_init_12 = true;
    while(true) {
        if (all(loop_bound_12 == uint2(0u, 0u))) { break; }
        loop_bound_12 -= uint2(loop_bound_12.y == 0u, 1u);
        if (!loop_init_12) {
            int _e785 = c9_;
            c9_ = asint(asuint(_e785) + asuint(int(1)));
        }
        loop_init_12 = false;
        int _e705 = c9_;
        if ((_e705 < int(9))) {
        } else {
            break;
        }
        {
            int _e709 = c9_;
            int _e719 = c9_;
            uint c_2 = uint(asint(asuint(asint(asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.y) + asuint(naga_div(_e709, int(3))))) - asuint(int(1)))) + asuint(gh_2)), gh_2)) * asuint(gw_2))) + asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.x) + asuint(naga_mod(_e719, int(3))))) - asuint(int(1)))) + asuint(gw_2)), gw_2))));
            uint a0_ = asuint(cellStart.Load(c_2*4));
            uint lv = asuint(cellStart.Load((LIVE_AT + c_2)*4));
            uint e0_ = asuint(cellStart.Load((c_2 + 1u)*4));
            int _e744 = c9_;
            int _e750 = c9_;
            float2 tent = max((0.0).xx, ((1.0).xx - abs((float2(float(asint(asuint(naga_mod(_e744, int(3))) - asuint(int(1)))), float(asint(asuint(naga_div(_e750, int(3))) - asuint(int(1))))) - mid))));
            float w_4 = ((tent.x * tent.y) * 9.0);
            float _e768 = totL;
            totL = (_e768 + (float(lv) * w_4));
            float _e772 = totM;
            totM = (_e772 + (float(((e0_ - a0_) - lv)) * w_4));
            uint _e778 = allL;
            allL = (_e778 + lv);
            uint _e780 = allM;
            allM = (_e780 + ((e0_ - a0_) - lv));
        }
    }
    float _e787 = totL;
    uint _e788 = allL;
    float strideL = max(1.0, (max(_e787, (float(_e788) / 3.0)) / 64.0));
    float _e797 = totM;
    uint _e798 = allM;
    uint _e805 = sim.maxScan;
    float _e807 = totL;
    float stride = max(1.0, (max(_e797, (float(_e798) / 3.0)) / max((float(_e805) - min(_e807, 64.0)), 48.0)));
    st = strideL;
    const float _e817 = rnd(s);
    at = ((strideL > 1.0) ? (_e817 * strideL) : 0.0);
    uint2 loop_bound_13 = uint2(4294967295u, 4294967295u);
    bool loop_init_13 = true;
    while(true) {
        if (all(loop_bound_13 == uint2(0u, 0u))) { break; }
        loop_bound_13 -= uint2(loop_bound_13.y == 0u, 1u);
        if (!loop_init_13) {
            int _e1533 = k_1;
            k_1 = asint(asuint(_e1533) + asuint(int(1)));
        }
        loop_init_13 = false;
        int _e826 = k_1;
        if ((_e826 < int(9))) {
        } else {
            break;
        }
        {
            int _e830 = k_1;
            int _e840 = k_1;
            uint cell = uint(asint(asuint(asint(asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.y) + asuint(naga_div(_e830, int(3))))) - asuint(int(1)))) + asuint(gh_2)), gh_2)) * asuint(gw_2))) + asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.x) + asuint(naga_mod(_e840, int(3))))) - asuint(int(1)))) + asuint(gw_2)), gw_2))));
            uint cs0_ = asuint(cellStart.Load(cell*4));
            uint _e857 = asuint(cellStart.Load((LIVE_AT + cell)*4));
            float len = float(_e857);
            uint2 loop_bound_14 = uint2(4294967295u, 4294967295u);
            bool loop_init_14 = true;
            while(true) {
                if (all(loop_bound_14 == uint2(0u, 0u))) { break; }
                loop_bound_14 -= uint2(loop_bound_14.y == 0u, 1u);
                if (!loop_init_14) {
                    float _e1527 = at;
                    float _e1528 = st;
                    at = (_e1527 + _e1528);
                }
                loop_init_14 = false;
                float _e859 = at;
                if ((_e859 < len)) {
                } else {
                    break;
                }
                {
                    float _e861 = at;
                    uint j_4 = (cs0_ + naga_f2u32(_e861));
                    Lite q_5 = ConstructLite(asfloat(sortedLite.Load2(j_4*32+0)), asuint(sortedLite.Load(j_4*32+8)), asuint(sortedLite.Load(j_4*32+12)), asuint(sortedLite.Load(j_4*32+16)), asuint(sortedLite.Load(j_4*32+20)), asuint(sortedLite.Load(j_4*32+24)), asuint(sortedLite.Load(j_4*32+28)));
                    d = (q_5.pos - p_12.pos);
                    float2 _e871 = d;
                    float2 _e872 = d;
                    d = (_e871 - (world * round((_e872 * invWorld))));
                    float2 _e877 = d;
                    float2 _e878 = d;
                    float r2_ = dot(_e877, _e878);
                    if (!((r2_ >= R2_))) {
                        local_30 = (r2_ < 1e-12);
                    } else {
                        local_30 = true;
                    }
                    bool _e887 = local_30;
                    if (_e887) {
                        continue;
                    }
                    float _e888 = nIn;
                    nIn = (_e888 + 1.0);
                    float r_2 = sqrt(r2_);
                    float x_9 = (r_2 * invR);
                    uint qk = (q_5.kr & 1023u);
                    if (((q_5.kr & JELLY_PIERCE) != 0u)) {
                        local_31 = (qk != p_12.kind);
                    } else {
                        local_31 = false;
                    }
                    bool _e906 = local_31;
                    if (_e906) {
                        local_32 = (r_2 < ((myR + asfloat(q_5.pad)) + 0.035));
                    } else {
                        local_32 = false;
                    }
                    bool _e916 = local_32;
                    if (_e916) {
                        float _e917 = tear;
                        tear = (_e917 + 10000.0);
                    }
                    if (((q_5.kr & JELLY_RENT) != 0u)) {
                        local_33 = (qk == p_12.kind);
                    } else {
                        local_33 = false;
                    }
                    bool _e930 = local_33;
                    if (_e930) {
                        local_34 = (r_2 < 0.42);
                    } else {
                        local_34 = false;
                    }
                    bool _e936 = local_34;
                    if (_e936) {
                        float _e937 = tear;
                        float _e938 = st;
                        tear = (_e937 + _e938);
                    }
                    bk = beta;
                    invBk = invBeta;
                    invOMk = invOM;
                    sigK = 1.0;
                    if ((qk == p_12.kind)) {
                        if (!(tail)) {
                            local_36 = ((q_5.kr & 32768u) != 0u);
                        } else {
                            local_36 = true;
                        }
                        bool _e958 = local_36;
                        local_35 = _e958;
                    } else {
                        local_35 = false;
                    }
                    bool withTail = local_35;
                    float tightQ = (withTail ? 1.0 : tight);
                    if ((tightQ > 0.0)) {
                        local_37 = (qk == p_12.kind);
                    } else {
                        local_37 = false;
                    }
                    bool _e970 = local_37;
                    if (_e970) {
                        float tq = ((0.085 * gSize) * (2.0 - (0.12 * float((_e22 + ((q_5.kr >> 10u) & 3u))))));
                        bk = lerp(beta, min(beta, (tq * invR)), tightQ);
                        float _e988 = bk;
                        invBk = (1.0 / _e988);
                        float _e991 = bk;
                        invOMk = (1.0 / (1.0 - _e991));
                        sigK = lerp(1.0, 0.2, tightQ);
                        if (!(tree)) {
                            local_38 = withTail;
                        } else {
                            local_38 = true;
                        }
                        bool _e1003 = local_38;
                        if (_e1003) {
                            sigK = 0.0;
                        }
                    }
                    join = false;
                    fr = ZeroValuefloat();
                    dfr = 0.0;
                    pull = 0.0;
                    uint _e1013 = budTurn;
                    if ((_e1013 < 3u)) {
                        local_39 = (qk == p_12.kind);
                    } else {
                        local_39 = false;
                    }
                    bool _e1021 = local_39;
                    if (_e1021) {
                        float2 _e1024 = d;
                        float2 _e1025 = budAt;
                        local_40 = (distance(_e1024, _e1025) < (0.7 * budGap));
                    } else {
                        local_40 = false;
                    }
                    bool _e1031 = local_40;
                    if (_e1031) {
                        budBlocked = true;
                    }
                    if (canHunt) {
                        local_41 = (qk != p_12.kind);
                    } else {
                        local_41 = false;
                    }
                    bool _e1038 = local_41;
                    float core = (_e1038 ? 0.15 : 1.0);
                    if (((q_5.kr & 4096u) != 0u)) {
                        local_42 = (r_2 < 0.5);
                    } else {
                        local_42 = false;
                    }
                    bool _e1052 = local_42;
                    if (_e1052) {
                        float _e1053 = plantN;
                        plantN = (_e1053 + 1.0);
                    }
                    if (((q_5.kr & 4096u) == 0u)) {
                        local_43 = (qk != p_12.kind);
                    } else {
                        local_43 = false;
                    }
                    bool _e1066 = local_43;
                    if (_e1066) {
                        float _e1067 = animN;
                        animN = (_e1067 + 1.0);
                    }
                    float _e1070 = bk;
                    if ((x_9 < _e1070)) {
                        float _e1072 = invBk;
                        fr = (((x_9 * _e1072) - 1.0) * core);
                        float _e1077 = invBk;
                        dfr = ((core * _e1077) * invR);
                    } else {
                        const float _e1082 = sdot(sg.z, q_5.s0_);
                        const float _e1085 = sdot(sg.w, q_5.s1_);
                        float a_2 = clamp(((_e1082 + _e1085) * 0.42), -1.0, 1.0);
                        float _e1096 = bk;
                        float _e1099 = invOMk;
                        float shape = (1.0 - (abs((((2.0 * x_9) - 1.0) - _e1096)) * _e1099));
                        float _e1104 = sigK;
                        fr = ((a_2 * shape) * _e1104);
                        if (canHunt) {
                            local_44 = (qk != p_12.kind);
                        } else {
                            local_44 = false;
                        }
                        bool _e1125 = local_44;
                        if (_e1125) {
                            local_45 = ((q_5.kr & walled) == 0u);
                        } else {
                            local_45 = false;
                        }
                        bool _e1133 = local_45;
                        float appetite = (_e1133 ? (((((q_5.kr & 4096u) != 0u) ? ((1.0 * gGlint) + (0.1 * gFlesh)) : gFlesh) * eatEff) * 0.12) : 0.0);
                        float _e1136 = fr;
                        fr = (_e1136 + (appetite * shape));
                        pull = (a_2 + appetite);
                    }
                    if (((q_5.kr & 16384u) != 0u)) {
                        local_46 = (qk != p_12.kind);
                    } else {
                        local_46 = false;
                    }
                    bool _e1150 = local_46;
                    if (_e1150) {
                        local_47 = (gFlesh <= 0.5);
                    } else {
                        local_47 = false;
                    }
                    bool _e1156 = local_47;
                    if (_e1156) {
                        local_48 = (gPhoto <= 0.4);
                    } else {
                        local_48 = false;
                    }
                    bool _e1162 = local_48;
                    if (_e1162) {
                        threat = true;
                        float _e1164 = fr;
                        fr = (_e1164 - ((0.5 * min(gSwim, 1.0)) * (1.0 - x_9)));
                    }
                    float _e1173 = crowd;
                    if (bonding) {
                        local_49 = (qk == p_12.kind);
                    } else {
                        local_49 = false;
                    }
                    bool _e1181 = local_49;
                    crowd = (_e1173 + ((1.0 - x_9) * (_e1181 ? 0.25 : 1.0)));
                    if (((q_5.kr & 4096u) != 0u)) {
                        float _e1192 = crowdP;
                        if (bonding) {
                            local_50 = (qk == p_12.kind);
                        } else {
                            local_50 = false;
                        }
                        bool _e1200 = local_50;
                        crowdP = (_e1192 + ((1.0 - x_9) * (_e1200 ? 0.25 : 1.0)));
                    }
                    if (DIAG) {
                        if ((x_9 < beta)) {
                            float _e1208 = overlap;
                            overlap = (_e1208 + 1.0);
                        }
                        if ((qk != p_12.kind)) {
                            local_51 = (r_2 < (0.5 * (myR + asfloat(q_5.pad))));
                        } else {
                            local_51 = false;
                        }
                        bool _e1222 = local_51;
                        if (_e1222) {
                            float _e1223 = deepOther;
                            deepOther = (_e1223 + 1.0);
                        }
                        if ((qk != p_12.kind)) {
                            local_52 = ((q_5.kr & 4096u) == 0u);
                        } else {
                            local_52 = false;
                        }
                        bool _e1236 = local_52;
                        if (_e1236) {
                            local_53 = (r_2 < 0.6);
                        } else {
                            local_53 = false;
                        }
                        bool _e1242 = local_53;
                        if (_e1242) {
                            float2 _e1243 = preyNear;
                            preyNear = (_e1243 + float2(float((r_2 < 0.3)), 1.0));
                        }
                    }
                    if ((r_2 < 0.42)) {
                        float w_5 = (1.0 - (r_2 / 0.42));
                        float _e1256 = pack;
                        pack = (_e1256 + (w_5 * w_5));
                    }
                    if ((qk == p_12.kind)) {
                        float2 _e1261 = kinVel;
                        uint _e1262 = q_5.vel;
                        kinVel = (_e1261 + float2(f16tof32(_e1262), f16tof32((_e1262) >> 16)));
                        float _e1265 = kinN;
                        kinN = (_e1265 + 1.0);
                        if (((q_5.kr & 32768u) != 0u)) {
                            local_54 = (r_2 < 0.6);
                        } else {
                            local_54 = false;
                        }
                        bool _e1278 = local_54;
                        if (_e1278) {
                            tailNear = true;
                        }
                    }
                    if ((r_2 < 0.42)) {
                        if ((qk == p_12.kind)) {
                            float w_6 = (1.0 - (r_2 / 0.42));
                            float3 _e1288 = csum;
                            uint _e1289 = q_5.col;
                            csum = (_e1288 + ((float4(_e1289 & 0xFF, _e1289 >> 8 & 0xFF, _e1289 >> 16 & 0xFF, _e1289 >> 24) / 255.0).xyz * w_6));
                            float _e1294 = wsum;
                            wsum = (_e1294 + w_6);
                        }
                        if (bonding) {
                            local_55 = !(tree);
                        } else {
                            local_55 = false;
                        }
                        bool _e1300 = local_55;
                        if (_e1300) {
                            local_56 = (qk == p_12.kind);
                        } else {
                            local_56 = false;
                        }
                        bool _e1306 = local_56;
                        if (_e1306) {
                            uint _e1309 = n1_;
                            local_57 = (j_4 != _e1309);
                        } else {
                            local_57 = false;
                        }
                        bool _e1312 = local_57;
                        if (_e1312) {
                            uint _e1315 = n2_;
                            local_58 = (j_4 != _e1315);
                        } else {
                            local_58 = false;
                        }
                        bool _e1318 = local_58;
                        if (_e1318) {
                            local_59 = ((q_5.kr & 40960u) == 0u);
                        } else {
                            local_59 = false;
                        }
                        bool _e1327 = local_59;
                        if (_e1327) {
                            if (!(keep1_)) {
                                float _e1333 = d1_;
                                local_61 = (r_2 < _e1333);
                            } else {
                                local_61 = false;
                            }
                            bool _e1336 = local_61;
                            if (!(_e1336)) {
                                if (!(keep2_)) {
                                    float _e1343 = d2_;
                                    local_63 = (r_2 < _e1343);
                                } else {
                                    local_63 = false;
                                }
                                bool _e1346 = local_63;
                                local_62 = _e1346;
                            } else {
                                local_62 = true;
                            }
                            bool _e1348 = local_62;
                            local_60 = _e1348;
                        } else {
                            local_60 = false;
                        }
                        bool _e1350 = local_60;
                        join = _e1350;
                    }
                    if (seekHunt) {
                        local_64 = (r_2 < 0.3);
                    } else {
                        local_64 = false;
                    }
                    bool _e1356 = local_64;
                    if (_e1356) {
                        local_65 = (qk != p_12.kind);
                    } else {
                        local_65 = false;
                    }
                    bool _e1362 = local_65;
                    if (_e1362) {
                        local_66 = ((q_5.kr & (8192u | walled)) == 0u);
                    } else {
                        local_66 = false;
                    }
                    bool _e1372 = local_66;
                    if (_e1372) {
                        const float _e1375 = sdot(q_5.s0_, q_5.s0_);
                        const float _e1378 = sdot(q_5.s1_, q_5.s1_);
                        const float _e1382 = sdot(q_5.s0_, sg.x);
                        const float _e1385 = sdot(q_5.s1_, sg.y);
                        float far = (((_e1375 + _e1378) - (2.0 * (_e1382 + _e1385))) + myNorm);
                        if ((far > 0.8)) {
                            bool plant = ((q_5.kr & 4096u) != 0u);
                            float pref = (plant ? ((1.0 * gGlint) + (0.1 * gFlesh)) : gFlesh);
                            float sc = (pref - r_2);
                            if ((pref > 0.15)) {
                                float _e1409 = foodScore;
                                local_67 = (sc > _e1409);
                            } else {
                                local_67 = false;
                            }
                            bool _e1412 = local_67;
                            if (_e1412) {
                                foodScore = sc;
                                food = j_4;
                            }
                            if ((pref > 0.15)) {
                                local_68 = coarse;
                            } else {
                                local_68 = false;
                            }
                            bool _e1418 = local_68;
                            if (_e1418) {
                                float4 _e1420 = fsc;
                                bool4 gt_2 = ((sc).xxxx > _e1420);
                                uint4 _e1422 = fc;
                                const uint4 _e1424 = pushedU(_e1422, (j_4).xxxx, gt_2);
                                fc = _e1424;
                                float4 _e1425 = fsc;
                                const float4 _e1427 = pushedF(_e1425, (sc).xxxx, gt_2);
                                fsc = _e1427;
                            }
                        }
                    }
                    float _e1428 = bk;
                    if ((x_9 >= _e1428)) {
                        float _e1432 = bk;
                        float _e1439 = invOMk;
                        float _e1442 = pull;
                        dfr = ((((((2.0 * x_9) < (1.0 + _e1432)) ? 2.0 : -2.0) * _e1439) * invR) * _e1442);
                    }
                    float2 _e1444 = force;
                    float2 _e1445 = d;
                    float _e1446 = fr;
                    force = (_e1444 + (_e1445 * (_e1446 / r_2)));
                    if (coarse) {
                        float _e1450 = fr;
                        float gr_4 = (_e1450 / r_2);
                        float _e1452 = dfr;
                        float _e1454 = fr;
                        float c_3 = (((_e1452 * r_2) - _e1454) / (r2_ * r_2));
                        float3 _e1458 = jF;
                        float _e1460 = d.x;
                        float _e1463 = d.x;
                        float _e1467 = d.x;
                        float _e1470 = d.y;
                        float _e1473 = d.y;
                        float _e1476 = d.y;
                        jF = (_e1458 - float3((gr_4 + ((c_3 * _e1460) * _e1463)), ((c_3 * _e1467) * _e1470), (gr_4 + ((c_3 * _e1473) * _e1476))));
                        float w_7 = (abs(gr_4) + (abs(c_3) * r2_));
                        float2 _e1485 = vN;
                        uint _e1486 = q_5.vel;
                        vN = (_e1485 + (float2(f16tof32(_e1486), f16tof32((_e1486) >> 16)) * w_7));
                        float _e1490 = wN;
                        wN = (_e1490 + w_7);
                        float _e1492 = wN2_;
                        wN2_ = (_e1492 + (w_7 * w_7));
                    }
                    bool _e1495 = join;
                    if (_e1495) {
                        uint _e1499 = n1_;
                        uint _e1502 = n2_;
                        const bool _e1504 = joinable(i_10, j_4, (keep1_ ? _e1499 : NONE), (keep2_ ? _e1502 : NONE));
                        local_69 = _e1504;
                    } else {
                        local_69 = false;
                    }
                    bool _e1506 = local_69;
                    if (_e1506) {
                        if (!(keep1_)) {
                            float _e1510 = d1_;
                            local_70 = (r_2 < _e1510);
                        } else {
                            local_70 = false;
                        }
                        bool _e1513 = local_70;
                        if (_e1513) {
                            if (!(keep2_)) {
                                float _e1515 = d1_;
                                d2_ = _e1515;
                                uint _e1516 = n1_;
                                n2_ = _e1516;
                                float2 _e1517 = dn1_;
                                dn2_ = _e1517;
                            }
                            d1_ = r_2;
                            n1_ = j_4;
                            float2 _e1518 = d;
                            dn1_ = _e1518;
                        } else {
                            if (!(keep2_)) {
                                float _e1522 = d2_;
                                local_71 = (r_2 < _e1522);
                            } else {
                                local_71 = false;
                            }
                            bool _e1525 = local_71;
                            if (_e1525) {
                                d2_ = r_2;
                                n2_ = j_4;
                                float2 _e1526 = d;
                                dn2_ = _e1526;
                            }
                        }
                    }
                }
            }
            float _e1530 = at;
            at = (_e1530 - len);
        }
    }
    {
        float toM = (strideL / stride);
        float _e1536 = overlap;
        overlap = (_e1536 * toM);
        float _e1538 = deepOther;
        deepOther = (_e1538 * toM);
        float2 _e1540 = preyNear;
        preyNear = (_e1540 * toM);
        float2 _e1542 = force;
        force = (_e1542 * toM);
        float _e1544 = crowd;
        crowd = (_e1544 * toM);
        float _e1546 = crowdP;
        crowdP = (_e1546 * toM);
        float _e1548 = pack;
        pack = (_e1548 * toM);
        float2 _e1550 = kinVel;
        kinVel = (_e1550 * toM);
        float _e1552 = kinN;
        kinN = (_e1552 * toM);
        float3 _e1554 = jF;
        jF = (_e1554 * toM);
        float _e1556 = nIn;
        nIn = (_e1556 * toM);
    }
    st = stride;
    const float _e1558 = rnd(s);
    at = ((stride > 1.0) ? (_e1558 * stride) : 0.0);
    uint _e1564 = allM;
    if ((_e1564 > 0u)) {
        uint2 loop_bound_15 = uint2(4294967295u, 4294967295u);
        bool loop_init_15 = true;
        while(true) {
            if (all(loop_bound_15 == uint2(0u, 0u))) { break; }
            loop_bound_15 -= uint2(loop_bound_15.y == 0u, 1u);
            if (!loop_init_15) {
                int _e1920 = k_2;
                k_2 = asint(asuint(_e1920) + asuint(int(1)));
            }
            loop_init_15 = false;
            int _e1569 = k_2;
            if ((_e1569 < int(9))) {
            } else {
                break;
            }
            {
                int _e1573 = k_2;
                int _e1583 = k_2;
                uint cell_1 = uint(asint(asuint(asint(asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.y) + asuint(naga_div(_e1573, int(3))))) - asuint(int(1)))) + asuint(gh_2)), gh_2)) * asuint(gw_2))) + asuint(naga_mod(asint(asuint(asint(asuint(asint(asuint(cc.x) + asuint(naga_mod(_e1583, int(3))))) - asuint(int(1)))) + asuint(gw_2)), gw_2))));
                uint cs0_1 = asuint(cellStart.Load(cell_1*4));
                uint lvk = asuint(cellStart.Load((LIVE_AT + cell_1)*4));
                uint rs0_ = (cs0_1 + lvk);
                uint _e1606 = asuint(cellStart.Load((cell_1 + 1u)*4));
                float len_1 = float((_e1606 - rs0_));
                uint2 loop_bound_16 = uint2(4294967295u, 4294967295u);
                bool loop_init_16 = true;
                while(true) {
                    if (all(loop_bound_16 == uint2(0u, 0u))) { break; }
                    loop_bound_16 -= uint2(loop_bound_16.y == 0u, 1u);
                    if (!loop_init_16) {
                        float _e1914 = at;
                        float _e1915 = st;
                        at = (_e1914 + _e1915);
                    }
                    loop_init_16 = false;
                    float _e1609 = at;
                    if ((_e1609 < len_1)) {
                    } else {
                        break;
                    }
                    {
                        float _e1611 = at;
                        uint j_5 = (rs0_ + naga_f2u32(_e1611));
                        Lite q_6 = ConstructLite(asfloat(sortedLite.Load2(j_5*32+0)), asuint(sortedLite.Load(j_5*32+8)), asuint(sortedLite.Load(j_5*32+12)), asuint(sortedLite.Load(j_5*32+16)), asuint(sortedLite.Load(j_5*32+20)), asuint(sortedLite.Load(j_5*32+24)), asuint(sortedLite.Load(j_5*32+28)));
                        d_1 = (q_6.pos - p_12.pos);
                        float2 _e1621 = d_1;
                        float2 _e1622 = d_1;
                        d_1 = (_e1621 - (world * round((_e1622 * invWorld))));
                        float2 _e1627 = d_1;
                        float2 _e1628 = d_1;
                        float r2_1 = dot(_e1627, _e1628);
                        if (!((r2_1 >= R2_))) {
                            local_72 = (r2_1 < 1e-12);
                        } else {
                            local_72 = true;
                        }
                        bool _e1637 = local_72;
                        if (_e1637) {
                            continue;
                        }
                        float _e1638 = nIn;
                        nIn = (_e1638 + 1.0);
                        float r_3 = sqrt(r2_1);
                        float x_10 = (r_3 * invR);
                        uint qk_1 = (q_6.kr & 1023u);
                        fr_1 = 0.0;
                        pull_1 = 0.0;
                        if ((x_10 >= beta)) {
                            const float _e1653 = sdot(sg.z, q_6.s0_);
                            const float _e1656 = sdot(sg.w, q_6.s1_);
                            float a_3 = clamp(((_e1653 + _e1656) * 0.42), -1.0, 1.0);
                            float shape_1 = (1.0 - (abs((((2.0 * x_10) - 1.0) - beta)) * invOM));
                            fr_1 = ((a_3 * shape_1) * 0.6);
                            pull_1 = (a_3 * 0.6);
                            if (hungry) {
                                local_73 = (qk_1 != STONE);
                            } else {
                                local_73 = false;
                            }
                            bool _e1682 = local_73;
                            if (_e1682) {
                                local_74 = (qk_1 != FRAMBOID);
                            } else {
                                local_74 = false;
                            }
                            bool _e1688 = local_74;
                            if (_e1688) {
                                local_75 = (qk_1 != SILT);
                            } else {
                                local_75 = false;
                            }
                            bool _e1694 = local_75;
                            if (_e1694) {
                                float _e1695 = fr_1;
                                fr_1 = (_e1695 + (((dv * eatEff) * 0.35) * shape_1));
                                float _e1701 = pull_1;
                                pull_1 = (_e1701 + ((dv * eatEff) * 0.35));
                            }
                        }
                        if (!((qk_1 == STONE))) {
                            local_76 = (qk_1 == FRAMBOID);
                        } else {
                            local_76 = true;
                        }
                        bool _e1714 = local_76;
                        if (_e1714) {
                            if ((r_3 < 0.32)) {
                                float2 _e1717 = stoneF;
                                float2 _e1718 = d_1;
                                stoneF = (_e1717 + (_e1718 * ((r_3 - 0.32) / (0.32 * r_3))));
                                float gs = ((r_3 - 0.32) / (0.32 * r_3));
                                float cs = (1.0 / (r2_1 * r_3));
                                float3 _e1734 = jS;
                                float _e1736 = d_1.x;
                                float _e1739 = d_1.x;
                                float _e1743 = d_1.x;
                                float _e1746 = d_1.y;
                                float _e1749 = d_1.y;
                                float _e1752 = d_1.y;
                                jS = (_e1734 - float3((gs + ((cs * _e1736) * _e1739)), ((cs * _e1743) * _e1746), (gs + ((cs * _e1749) * _e1752))));
                            }
                            if ((r_3 < 0.5)) {
                                float _e1759 = stoneN;
                                stoneN = (_e1759 + 1.0);
                            }
                        } else {
                            if ((qk_1 == SILT)) {
                                float _e1764 = nutr;
                                nutr = (_e1764 + 1.0);
                            }
                            rc = r_3;
                            if ((qk_1 == SILT)) {
                                local_77 = coarse;
                            } else {
                                local_77 = false;
                            }
                            bool _e1773 = local_77;
                            if (_e1773) {
                                uint _e1774 = q_6.vel;
                                float2 _e1776 = selfVel;
                                float2 w_8 = (float2(f16tof32(_e1774), f16tof32((_e1774) >> 16)) - _e1776);
                                float ww = dot(w_8, w_8);
                                float2 _e1779 = d_1;
                                float2 _e1780 = d_1;
                                float _e1786 = sim.dt;
                                rc = length((_e1779 + (w_8 * ((ww > 1e-12) ? clamp((-(dot(_e1780, w_8)) / ww), 0.0, _e1786) : 0.0))));
                            }
                            if ((qk_1 == SILT)) {
                                float _e1800 = rc;
                                local_78 = (_e1800 < 0.3);
                            } else {
                                local_78 = false;
                            }
                            bool _e1804 = local_78;
                            if (_e1804) {
                                float _e1805 = rc;
                                float _e1806 = siltD;
                                if ((_e1805 < _e1806)) {
                                    float _e1808 = siltD;
                                    siltD2_ = _e1808;
                                    uint _e1809 = silt;
                                    silt2_ = _e1809;
                                    float _e1810 = rc;
                                    siltD = _e1810;
                                    silt = j_5;
                                } else {
                                    float _e1811 = rc;
                                    float _e1812 = siltD2_;
                                    if ((_e1811 < _e1812)) {
                                        float _e1814 = rc;
                                        siltD2_ = _e1814;
                                        silt2_ = j_5;
                                    }
                                }
                            } else {
                                if ((qk_1 != SILT)) {
                                    local_79 = (r_3 < 0.3);
                                } else {
                                    local_79 = false;
                                }
                                bool _e1822 = local_79;
                                if (_e1822) {
                                    local_80 = seek;
                                } else {
                                    local_80 = false;
                                }
                                bool _e1826 = local_80;
                                if (_e1826) {
                                    float sc_1 = (dv - r_3);
                                    if ((dv > 0.15)) {
                                        float _e1832 = foodScore;
                                        local_81 = (sc_1 > _e1832);
                                    } else {
                                        local_81 = false;
                                    }
                                    bool _e1835 = local_81;
                                    if (_e1835) {
                                        foodScore = sc_1;
                                        food = j_5;
                                    }
                                    if ((dv > 0.15)) {
                                        local_82 = coarse;
                                    } else {
                                        local_82 = false;
                                    }
                                    bool _e1841 = local_82;
                                    if (_e1841) {
                                        float4 _e1843 = fsc;
                                        bool4 gt_3 = ((sc_1).xxxx > _e1843);
                                        uint4 _e1845 = fc;
                                        const uint4 _e1847 = pushedU(_e1845, (j_5).xxxx, gt_3);
                                        fc = _e1847;
                                        float4 _e1848 = fsc;
                                        const float4 _e1850 = pushedF(_e1848, (sc_1).xxxx, gt_3);
                                        fsc = _e1850;
                                    }
                                }
                            }
                        }
                        if ((x_10 >= beta)) {
                            float2 _e1852 = force;
                            float2 _e1853 = d_1;
                            float _e1854 = fr_1;
                            force = (_e1852 + (_e1853 * (_e1854 / r_3)));
                            if (coarse) {
                                float _e1868 = pull_1;
                                float dfr_1 = ((((((2.0 * x_10) < (1.0 + beta)) ? 2.0 : -2.0) * invOM) * invR) * _e1868);
                                float _e1870 = fr_1;
                                float gr_5 = (_e1870 / r_3);
                                float _e1873 = fr_1;
                                float c_4 = (((dfr_1 * r_3) - _e1873) / (r2_1 * r_3));
                                float3 _e1877 = jF;
                                float _e1879 = d_1.x;
                                float _e1882 = d_1.x;
                                float _e1886 = d_1.x;
                                float _e1889 = d_1.y;
                                float _e1892 = d_1.y;
                                float _e1895 = d_1.y;
                                jF = (_e1877 - float3((gr_5 + ((c_4 * _e1879) * _e1882)), ((c_4 * _e1886) * _e1889), (gr_5 + ((c_4 * _e1892) * _e1895))));
                                float w_9 = (abs(gr_5) + (abs(c_4) * r2_1));
                                float2 _e1904 = vN;
                                uint _e1905 = q_6.vel;
                                vN = (_e1904 + (float2(f16tof32(_e1905), f16tof32((_e1905) >> 16)) * w_9));
                                float _e1909 = wN;
                                wN = (_e1909 + w_9);
                                float _e1911 = wN2_;
                                wN2_ = (_e1911 + (w_9 * w_9));
                            }
                        }
                    }
                }
                float _e1917 = at;
                at = (_e1917 - len_1);
            }
        }
    }
    float _e1922 = overlap;
    overlap = (_e1922 * stride);
    float _e1924 = deepOther;
    deepOther = (_e1924 * stride);
    float2 _e1926 = preyNear;
    preyNear = (_e1926 * stride);
    float2 _e1928 = force;
    force = (_e1928 * stride);
    uint _e1933 = asuint(sortedLite.Load(8+i_10*32));
    if (((_e1933 & JELLY_WALL) != 0u)) {
        float _e1940 = tear;
        if (!((_e1940 >= 10000.0))) {
            const bool _e1948 = needleAt(p_12.pos, 0.18);
            local_84 = _e1948;
        } else {
            local_84 = true;
        }
        bool _e1950 = local_84;
        local_83 = _e1950;
    } else {
        local_83 = false;
    }
    bool _e1952 = local_83;
    pierced = _e1952;
    bool _e1953 = pierced;
    if (!(_e1953)) {
        uint _e1960 = asuint(sortedLite.Load(8+i_10*32));
        if (((_e1960 & JELLY_WALL) != 0u)) {
            float _e1967 = tear;
            local_86 = (_e1967 > 0.0);
        } else {
            local_86 = false;
        }
        bool _e1971 = local_86;
        if (_e1971) {
            const float _e1974 = rnd(s);
            float _e1975 = tear;
            float _e1980 = sim.dt;
            local_87 = (_e1974 < ((_e1975 * 15.0) * _e1980));
        } else {
            local_87 = false;
        }
        bool _e1984 = local_87;
        local_85 = _e1984;
    } else {
        local_85 = true;
    }
    bool _e1986 = local_85;
    rend = _e1986;
    float _e1987 = nIn;
    float social = (24.0 / max(24.0, (_e1987 * stride)));
    float2 _e1993 = force;
    force = (_e1993 * social);
    float3 _e1995 = jF;
    jF = (_e1995 * social);
    float _e1997 = crowd;
    crowd = (_e1997 * stride);
    float _e1999 = pack;
    pack = (_e1999 * stride);
    float _e2001 = nutr;
    nutr = (_e2001 * stride);
    float2 _e2003 = kinVel;
    kinVel = (_e2003 * stride);
    float _e2005 = kinN;
    kinN = (_e2005 * stride);
    float2 _e2007 = stoneF;
    stoneF = (_e2007 * stride);
    float _e2009 = stoneN;
    stoneN = (_e2009 * stride);
    float _e2011 = plantN;
    plantN = (_e2011 * stride);
    float _e2013 = animN;
    animN = (_e2013 * stride);
    uint so = (i_10 * SENSE_W);
    float2 _e2017 = force;
    sPut2_(so, _e2017);
    float2 _e2020 = stoneF;
    sPut2_((so + 2u), _e2020);
    float2 _e2023 = kinVel;
    sPut2_((so + 4u), _e2023);
    float _e2026 = kinN;
    sPut((so + 6u), _e2026);
    float _e2029 = crowdP;
    sPut((so + 7u), _e2029);
    float _e2032 = nutr;
    sPut((so + 8u), _e2032);
    float _e2035 = pack;
    sPut((so + 9u), _e2035);
    float _e2038 = stoneN;
    sPut((so + 10u), _e2038);
    float _e2041 = plantN;
    sPut((so + 11u), _e2041);
    float _e2044 = animN;
    sPut((so + 12u), _e2044);
    float3 _e2049 = csum;
    float _e2050 = wsum;
    float _e2055 = wsum;
    float4 _e2059 = float4((_e2049 / (max(_e2050, 1e-9)).xxx), float((_e2055 > 0.0)));
    sense.Store((so + 13u)*4, asuint((uint(round(clamp(_e2059[0], 0.0, 1.0) * 255.0)) | uint(round(clamp(_e2059[1], 0.0, 1.0) * 255.0)) << 8 | uint(round(clamp(_e2059[2], 0.0, 1.0) * 255.0)) << 16 | uint(round(clamp(_e2059[3], 0.0, 1.0) * 255.0)) << 24)));
    uint _e2065 = n1_;
    sense.Store((so + 14u)*4, asuint(_e2065));
    uint _e2070 = n2_;
    sense.Store((so + 15u)*4, asuint(_e2070));
    uint _e2075 = food;
    sense.Store((so + 16u)*4, asuint(_e2075));
    uint _e2080 = silt;
    sense.Store((so + 17u)*4, asuint(_e2080));
    bool _e2094 = budBlocked;
    bool _e2099 = tailNear;
    bool _e2104 = hasKid;
    uint _e2107 = budTurn;
    uint _e2111 = torn;
    bool _e2119 = threat;
    bool _e2124 = rend;
    bool _e2129 = pierced;
    sense.Store((so + 18u)*4, asuint(((((((((((keep1_ ? 1u : 0u) | (keep2_ ? 2u : 0u)) | (_e2094 ? 4u : 0u)) | (_e2099 ? 8u : 0u)) | (_e2104 ? 16u : 0u)) | (_e2107 << 5u)) | (min(_e2111, 3u) << 7u)) | (_e2119 ? 512u : 0u)) | (_e2124 ? 1024u : 0u)) | (_e2129 ? 2048u : 0u))));
    if (coarse) {
        float3 _e2134 = jF;
        sPut2_((so + 19u), (_e2134.xy * stride));
        float _e2140 = jF.z;
        sPut((so + 21u), (_e2140 * stride));
        float3 _e2144 = jS;
        sPut2_((so + 22u), (_e2144.xy * stride));
        float _e2150 = jS.z;
        sPut((so + 24u), (_e2150 * stride));
        float2 _e2154 = vN;
        sPut2_((so + 25u), _e2154);
        float _e2157 = wN;
        sPut((so + 27u), _e2157);
        float _e2160 = wN2_;
        sPut((so + 28u), _e2160);
        uint _e2166 = fc.y;
        sense.Store((so + 29u)*4, asuint(_e2166));
        uint _e2172 = fc.z;
        sense.Store((so + 30u)*4, asuint(_e2172));
        uint _e2178 = fc.w;
        sense.Store((so + 31u)*4, asuint(_e2178));
        uint _e2183 = silt2_;
        sense.Store((so + 32u)*4, asuint(_e2183));
    }
    if (DIAG) {
        float _e2187 = crowd;
        sPut((so + 34u), _e2187);
        float _e2190 = overlap;
        sPut((so + 35u), _e2190);
        float _e2193 = deepOther;
        sPut((so + 36u), _e2193);
        float2 _e2196 = preyNear;
        sPut2_((so + 37u), _e2196);
        return;
    } else {
        return;
    }
}
