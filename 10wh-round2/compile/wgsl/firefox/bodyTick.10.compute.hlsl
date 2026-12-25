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

static const uint CYST = 14u;
static const uint NONE = 4294967295u;
static const uint MAX_CELLS = 524288u;
static const uint JELLY_TORN = 1073741824u;
static const uint LIFE_WG = 128u;
static const uint HAND_WORDS = 38732u;
static const uint NOTE_WORDS = 16388u;
static const uint HEAT_ACC_WORDS = 1048644u;
static const uint BACK = 6u;
static const uint BW = 9u;
static const uint SW = 18u;
static const bool HEAT_ON = true;
static const bool SUBSTEP = true;
static const bool IDLE_HAND = false;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer parts : register(u1);
RWByteAddressBuffer sortedFull : register(u2);
RWByteAddressBuffer genomes : register(u10);
RWByteAddressBuffer ledger : register(u11);
RWByteAddressBuffer livingList : register(u12);
RWByteAddressBuffer bondsNow : register(u15);
ByteAddressBuffer thermal : register(t18);
static uint subK = (uint)0;
cbuffer subTick : register(b25) { uint subTick; }
RWByteAddressBuffer subL : register(u26);

float atan2z(float y, float x)
{
    bool local_3 = (bool)0;

    if ((x == 0.0)) {
        local_3 = (y == 0.0);
    } else {
        local_3 = false;
    }
    bool _e10 = local_3;
    return (_e10 ? 0.0 : atan2(y, x));
}

uint roleOf(uint info)
{
    return ((info >> 4u) & 3u);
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

Grow growOf(Genome g)
{
    uint _e2 = g.dev.w;
    float4 w_1 = (float4(_e2 & 0xFF, _e2 >> 8 & 0xFF, _e2 >> 16 & 0xFF, _e2 >> 24) / 255.0);
    uint every = (g.dev.z >> 29u);
    float curl = ((w_1.y * 2.0) - 1.0);
    const Grow grow = ConstructGrow((g.dev.x >= 2147483648u), lerp(0.25, 2.1, (float((g.dev.y >> 24u)) / 255.0)), ((every == 1u) ? 2u : every), (((curl * curl) * curl) * 0.7), min(naga_f2u32((w_1.z * 5.0)), 4u), min(naga_f2u32((w_1.w * 4.0)), 3u), float3(g.beat.x, (g.beat.y * 6.2831855), g.beat.z));
    return grow;
}

bool tailCell(Genome g_1, uint info_5)
{
    bool local_4 = (bool)0;
    bool local_5 = (bool)0;
    bool local_6 = (bool)0;

    if ((g_1.dev.x < 2147483648u)) {
        local_4 = (g_1.adhesion > 0.15);
    } else {
        local_4 = false;
    }
    bool _e12 = local_4;
    if (_e12) {
        local_5 = (g_1.tail.x > 0.0);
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

Grow growAt(Genome g_2, uint info_6)
{
    Grow gr = (Grow)0;

    const Grow _e2 = growOf(g_2);
    gr = _e2;
    const bool _e4 = tailCell(g_2, info_6);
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
    bool local_7 = (bool)0;

    if ((gr_1.pattern == 4u)) {
        local_7 = ((gen & 1u) == 1u);
    } else {
        local_7 = false;
    }
    bool _e16 = local_7;
    float curl_1 = (_e16 ? -(gr_1.curl) : gr_1.curl);
    float side = (float((turn == 1u)) - float((turn == 2u)));
    return (curl_1 + ((side * gr_1.angle) * ((gr_1.pattern == 3u) ? 0.5 : 1.0)));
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

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

bool drawn(uint id)
{
    uint lo = 0u;
    uint hi = (uint)0;
    bool local_8 = (bool)0;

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
            if ((_e21 < id)) {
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
        local_8 = (_e33 == id);
    } else {
        local_8 = false;
    }
    bool _e36 = local_8;
    return _e36;
}

uint2 bondsOf(uint i_1)
{
    uint _e5 = asuint(bondsNow.Load((i_1 * BW)*4));
    uint _e12 = asuint(bondsNow.Load(((i_1 * BW) + 1u)*4));
    return uint2(_e5, _e12);
}

uint subAt(uint i_2)
{
    uint _e4 = sim.count;
    return ((BW * _e4) + (SW * i_2));
}

uint subMark(uint i_3)
{
    uint _e4 = sim.count;
    return ((27u * _e4) + i_3);
}

bool subMoved(uint x_1)
{
    bool local_9 = (bool)0;

    uint _e3 = sim.count;
    if ((x_1 < _e3)) {
        const uint _e8 = subMark(x_1);
        uint _e10 = asuint(bondsNow.Load(_e8*4));
        uint _e13 = sim.frame;
        local_9 = (_e10 == (_e13 + 1u));
    } else {
        local_9 = false;
    }
    bool _e18 = local_9;
    return _e18;
}

float4 subWords(uint o)
{
    uint _e3 = asuint(bondsNow.Load(o*4));
    uint _e8 = asuint(bondsNow.Load((o + 1u)*4));
    uint _e13 = asuint(bondsNow.Load((o + 2u)*4));
    uint _e18 = asuint(bondsNow.Load((o + 3u)*4));
    return asfloat(uint4(_e3, _e8, _e13, _e18));
}

uint subSlot(uint x_2, uint k_3)
{
    const uint _e2 = subAt(x_2);
    return ((_e2 + 10u) + (4u * (k_3 & 1u)));
}

float4 subState(uint x_3, uint k_4)
{
    const uint _e2 = subSlot(x_3, k_4);
    const float4 _e3 = subWords(_e2);
    return _e3;
}

uint backOf(uint i_4, uint k_5)
{
    uint _e9 = asuint(bondsNow.Load((((i_4 * BW) + 2u) + k_5)*4));
    return _e9;
}

uint backN(uint i_5)
{
    const uint _e2 = backOf(i_5, 0u);
    return min(_e2, BACK);
}

bool holdsBack(uint j, uint i_6)
{
    bool local_10 = (bool)0;
    bool r = (bool)0;
    uint k_6 = 0u;
    bool local_11 = (bool)0;

    const uint2 _e2 = bondsOf(j);
    const uint _e3 = backN(j);
    if (!((_e2.x == i_6))) {
        local_10 = (_e2.y == i_6);
    } else {
        local_10 = true;
    }
    bool _e12 = local_10;
    r = _e12;
    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init) {
            uint _e30 = k_6;
            k_6 = (_e30 + 1u);
        }
        loop_init = false;
        uint _e16 = k_6;
        if ((_e16 < _e3)) {
        } else {
            break;
        }
        {
            bool _e18 = r;
            if (!(_e18)) {
                uint _e23 = k_6;
                const uint _e25 = backOf(j, (1u + _e23));
                local_11 = (_e25 == i_6);
            } else {
                local_11 = true;
            }
            bool _e28 = local_11;
            r = _e28;
        }
    }
    bool _e32 = r;
    return _e32;
}

float2 handD(float2 p, float2 c)
{
    float2 d = (float2)0;

    d = (p - c);
    float2 _e4 = d;
    float2 _e7 = sim.world;
    float2 _e8 = d;
    float2 _e11 = sim.world;
    d = (_e4 - (_e7 * round((_e8 / _e11))));
    float2 _e16 = d;
    return _e16;
}

float needleW(float s)
{
    return (0.45 * pow(clamp((s / 3.0), 0.0, 1.0), 0.6));
}

bool cutAcross(float2 p_1, float2 d_1)
{
    bool local_12 = (bool)0;
    bool local_13 = (bool)0;

    float w_2 = sim.hand.more.y;
    if (true) {
        local_12 = (w_2 <= 0.0);
    } else {
        local_12 = true;
    }
    bool _e15 = local_12;
    if (_e15) {
        return false;
    }
    float4 _e20 = sim.hand.cut;
    const float2 _e22 = handD(_e20.xy, p_1);
    float4 _e26 = sim.hand.cut;
    float4 _e31 = sim.hand.cut;
    const float2 _e33 = handD(_e26.zw, _e31.xy);
    float c0_ = ((_e22.x * d_1.y) - (_e22.y * d_1.x));
    float c1_ = (((_e22.x + _e33.x) * d_1.y) - ((_e22.y + _e33.y) * d_1.x));
    float c2_ = ((-(_e22.x) * _e33.y) + (_e22.y * _e33.x));
    float c3_ = (((d_1.x - _e22.x) * _e33.y) - ((d_1.y - _e22.y) * _e33.x));
    if (((c0_ * c1_) < 0.0)) {
        local_13 = ((c2_ * c3_) < 0.0);
    } else {
        local_13 = false;
    }
    bool _e80 = local_13;
    if (_e80) {
        return true;
    }
    float t0_ = clamp((dot(-(_e22), _e33) / max(dot(_e33, _e33), 1e-8)), 0.0, 1.0);
    float t1_ = clamp((dot((d_1 - _e22), _e33) / max(dot(_e33, _e33), 1e-8)), 0.0, 1.0);
    float s0_ = clamp((dot(_e22, d_1) / max(dot(d_1, d_1), 1e-8)), 0.0, 1.0);
    float s1_ = clamp((dot((_e22 + _e33), d_1) / max(dot(d_1, d_1), 1e-8)), 0.0, 1.0);
    float m_1 = min(min(length((_e22 + (_e33 * t0_))), length(((_e22 + (_e33 * t1_)) - d_1))), min(length((_e22 - (d_1 * s0_))), length(((_e22 + _e33) - (d_1 * s1_)))));
    return (m_1 < w_2);
}

float2 suckFlow(uint id_1, float2 p_2, float h)
{
    bool local_14 = (bool)0;
    float v = 0.0;
    bool local_15 = (bool)0;
    bool local_16 = (bool)0;
    bool local_17 = (bool)0;

    float4 sk = sim.hand.suck;
    if (true) {
        local_14 = (sk.z <= 0.0);
    } else {
        local_14 = true;
    }
    bool _e16 = local_14;
    if (_e16) {
        return (0.0).xx;
    }
    const float2 _e20 = handD(sk.xy, p_2);
    float l = length(_e20);
    if ((sk.w > 0.0)) {
        local_15 = (l < sk.z);
    } else {
        local_15 = false;
    }
    bool _e32 = local_15;
    if (_e32) {
        v = sk.w;
    } else {
        uint _e38 = sim.hand.ids.w;
        if ((_e38 > 0u)) {
            local_16 = (l < (sk.z + 2.0));
        } else {
            local_16 = false;
        }
        bool _e48 = local_16;
        if (_e48) {
            const bool _e51 = drawn(id_1);
            local_17 = _e51;
        } else {
            local_17 = false;
        }
        bool _e53 = local_17;
        if (_e53) {
            v = 6.0;
        }
    }
    float _e59 = v;
    return ((_e20 / (max(l, 0.0001)).xx) * min((_e59 * h), l));
}

float2 needlePush(float2 p_3)
{
    bool local_18 = (bool)0;
    bool local_19 = (bool)0;

    float4 nd = sim.hand.needle;
    float L = length(nd.zw);
    if ((L <= 0.0)) {
        return (0.0).xx;
    }
    float2 ax = (nd.zw / (L).xx);
    float2 pp = float2(-(ax.y), ax.x);
    const float2 _e19 = handD(p_3, nd.xy);
    float s_1 = dot(_e19, ax);
    if ((s_1 > L)) {
        return (0.0).xx;
    }
    float lat = dot(_e19, pp);
    float _e29 = sim.hand.more.y;
    if ((_e29 > 0.0)) {
        float4 _e36 = sim.hand.cut;
        const float2 _e38 = handD(nd.xy, _e36.xy);
        float was = (lat + dot(_e38, pp));
        if (((was * lat) < 0.0)) {
            float sc = ((s_1 + dot(_e38, ax)) - ((was / (was - lat)) * dot(_e38, ax)));
            if ((sc >= 0.0)) {
                local_18 = (sc <= L);
            } else {
                local_18 = false;
            }
            bool _e57 = local_18;
            if (_e57) {
                local_19 = (s_1 >= 0.0);
            } else {
                local_19 = false;
            }
            bool _e63 = local_19;
            if (_e63) {
                const float _e65 = needleW(s_1);
                return (pp * ((float(sign(was)) * (_e65 + 0.06)) - lat));
            }
        }
    }
    float2 q = (_e19 - (ax * clamp(s_1, 0.0, L)));
    float l_1 = length(q);
    const float _e78 = needleW(clamp(s_1, 0.0, L));
    float w_3 = (_e78 + 0.06);
    if ((l_1 >= w_3)) {
        return (0.0).xx;
    }
    float2 side_1 = ((l_1 > 1e-5) ? (q / (max(l_1, 1e-9)).xx) : (pp * float(sign((lat + 1e-9)))));
    return (side_1 * (w_3 - l_1));
}

float2 rodPush(float2 p_4)
{
    bool local_20 = (bool)0;
    bool local_21 = (bool)0;

    float R = sim.hand.more.x;
    if ((R <= 0.0)) {
        return (0.0).xx;
    }
    float4 _e13 = sim.hand.rod;
    const float2 _e15 = handD(p_4, _e13.xy);
    float4 _e19 = sim.hand.rod;
    float4 _e24 = sim.hand.rod;
    const float2 _e26 = handD(_e19.xy, _e24.zw);
    float w_4 = (R + 0.04);
    float ml = dot(_e26, _e26);
    if ((ml > 1e-10)) {
        float2 b_2 = (_e15 + _e26);
        float t_1 = (dot(b_2, _e26) / ml);
        float2 side_2 = (b_2 - (_e26 * t_1));
        float sl = length(side_2);
        if ((t_1 > 0.0)) {
            local_20 = (t_1 < 1.0);
        } else {
            local_20 = false;
        }
        bool _e45 = local_20;
        if (_e45) {
            local_21 = (sl < R);
        } else {
            local_21 = false;
        }
        bool _e50 = local_21;
        if (_e50) {
            float2 u = ((sl > 1e-5) ? (side_2 / (sl).xx) : ((float2(-(_e26.y), _e26.x) * rsqrt(ml)) * float(sign(((frac(dot(p_4, float2(12.9898, 78.233))) - 0.5) + 1e-6)))));
            return (u * (w_4 - sl));
        }
    }
    float l_2 = length(_e15);
    if ((l_2 >= w_4)) {
        return (0.0).xx;
    }
    return ((l_2 > 1e-5) ? ((_e15 / (max(l_2, 1e-9)).xx) * (w_4 - l_2)) : float2(w_4, 0.0));
}

float2 handPush(float2 p_5)
{
    if (IDLE_HAND) {
        return (0.0).xx;
    }
    const float2 _e4 = needlePush(p_5);
    const float2 _e5 = rodPush(p_5);
    return (_e4 + _e5);
}

bool iceOn()
{
    bool local_22 = (bool)0;

    if (HEAT_ON) {
        float _e5 = asfloat(thermal.Load(8388608));
        local_22 = (asuint(_e5) != 0u);
    } else {
        local_22 = false;
    }
    bool _e10 = local_22;
    return _e10;
}

int naga_mod(int lhs, int rhs) {
    int divisor = ((lhs == int(-2147483647 - 1) & rhs == -1) | (rhs == 0)) ? 1 : rhs;
    return lhs - (lhs / divisor) * divisor;
}

uint wrapCell(int x_4, int y_1)
{
    uint _e5 = sim.grid.x;
    int gw = int(_e5);
    uint _e10 = sim.grid.y;
    int gh = int(_e10);
    uint _e19 = sim.grid.x;
    return ((uint(naga_mod(asint(asuint(naga_mod(y_1, gh)) + asuint(gh)), gh)) * _e19) + uint(naga_mod(asint(asuint(naga_mod(x_4, gw)) + asuint(gw)), gw)));
}

float blockCell(uint block, int x_5, int y_2)
{
    const uint _e6 = wrapCell(x_5, y_2);
    float _e9 = asfloat(thermal.Load(((block * MAX_CELLS) + _e6)*4));
    return _e9;
}

int2 naga_f2i32(float2 value) {
    return int2(clamp(value, -2147483600.0, 2147483500.0));
}

bool inIce(float2 p_6)
{
    const bool _e1 = iceOn();
    if (!(_e1)) {
        return false;
    }
    float2 u_1 = (p_6 - (0.5).xx);
    int2 i_11 = naga_f2i32(floor(u_1));
    float2 t_2 = (u_1 - floor(u_1));
    const float _e14 = blockCell(3u, i_11.x, i_11.y);
    const float _e20 = blockCell(3u, asint(asuint(i_11.x) + asuint(int(1))), i_11.y);
    const float _e28 = blockCell(3u, i_11.x, asint(asuint(i_11.y) + asuint(int(1))));
    const float _e36 = blockCell(3u, asint(asuint(i_11.x) + asuint(int(1))), asint(asuint(i_11.y) + asuint(int(1))));
    return (lerp(lerp(_e14, _e20, t_2.x), lerp(_e28, _e36, t_2.x), t_2.y) > 0.97);
}

float2 wrapPos(float2 p_7)
{
    float2 _e3 = sim.world;
    float2 _e6 = sim.world;
    return (p_7 - (_e3 * floor((p_7 / _e6))));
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

uint keepBond(uint i_7, uint j_1, Particle p_8)
{
    bool local_23 = (bool)0;
    bool local_24 = (bool)0;
    bool local_25 = (bool)0;
    float2 d_2 = (float2)0;

    uint _e5 = sim.count;
    if (!((j_1 >= _e5))) {
        local_23 = (j_1 == i_7);
    } else {
        local_23 = true;
    }
    bool _e12 = local_23;
    if (_e12) {
        return NONE;
    }
    Particle q_1 = ConstructParticle(asfloat(sortedFull.Load2(j_1*40+0)), asfloat(sortedFull.Load2(j_1*40+8)), asuint(sortedFull.Load(j_1*40+16)), asfloat(sortedFull.Load(j_1*40+20)), asfloat(sortedFull.Load(j_1*40+24)), asuint(sortedFull.Load(j_1*40+28)), asuint(sortedFull.Load(j_1*40+32)), asuint(sortedFull.Load(j_1*40+36)));
    if ((q_1.kind != p_8.kind)) {
        return NONE;
    }
    if (((q_1.info & 15u) == CYST)) {
        return NONE;
    }
    if (((q_1.info & JELLY_TORN) != 0u)) {
        const uint _e35 = genOf(q_1.info);
        local_24 = (_e35 < 20u);
    } else {
        local_24 = false;
    }
    bool _e39 = local_24;
    if (_e39) {
        uint _e47 = asuint(genomes.Load(0+48+q_1.kind*224));
        local_25 = (_e47 < 2147483648u);
    } else {
        local_25 = false;
    }
    bool _e51 = local_25;
    if (_e51) {
        return NONE;
    }
    d_2 = (q_1.pos - p_8.pos);
    float2 _e57 = d_2;
    float2 _e60 = sim.world;
    float2 _e61 = d_2;
    float2 _e64 = sim.world;
    d_2 = (_e57 - (_e60 * round((_e61 / _e64))));
    float2 _e69 = d_2;
    float2 _e70 = d_2;
    if ((dot(_e69, _e70) > 0.275625)) {
        return NONE;
    }
    float2 _e76 = d_2;
    const bool _e77 = cutAcross(p_8.pos, _e76);
    if (_e77) {
        return NONE;
    }
    return j_1;
}

float restTo(uint j_2, float size, uint role, float tight)
{
    if ((j_2 == NONE)) {
        return 0.0;
    }
    uint info_7 = asuint(sortedFull.Load(36+j_2*40));
    const uint _e13 = roleOf(info_7);
    const uint _e21 = orderOf(info_7);
    return lerp(0.231, ((0.0765 * size) * (2.0 - (0.12 * float((role + _e13))))), ((_e21 == 2u) ? 1.0 : tight));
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

bool treeCellAt(uint x_6)
{
    bool local_26 = (bool)0;
    bool local_27 = (bool)0;

    Particle q_2 = ConstructParticle(asfloat(sortedFull.Load2(x_6*40+0)), asfloat(sortedFull.Load2(x_6*40+8)), asuint(sortedFull.Load(x_6*40+16)), asfloat(sortedFull.Load(x_6*40+20)), asfloat(sortedFull.Load(x_6*40+24)), asuint(sortedFull.Load(x_6*40+28)), asuint(sortedFull.Load(x_6*40+32)), asuint(sortedFull.Load(x_6*40+36)));
    Genome g_3 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(q_2.kind*224+0+0)), asuint(genomes.Load4(q_2.kind*224+0+16)), asuint(genomes.Load4(q_2.kind*224+0+32))), asuint(genomes.Load4(q_2.kind*224+48)), asfloat(genomes.Load(q_2.kind*224+64)), asfloat(genomes.Load(q_2.kind*224+68)), asfloat(genomes.Load(q_2.kind*224+72)), asfloat(genomes.Load(q_2.kind*224+76)), asfloat(genomes.Load(q_2.kind*224+80)), asfloat(genomes.Load(q_2.kind*224+84)), asfloat(genomes.Load(q_2.kind*224+88)), asfloat(genomes.Load(q_2.kind*224+92)), asfloat(genomes.Load(q_2.kind*224+96)), asfloat(genomes.Load(q_2.kind*224+100)), asfloat(genomes.Load(q_2.kind*224+104)), asfloat(genomes.Load(q_2.kind*224+108)), asfloat(genomes.Load(q_2.kind*224+112)), asfloat(genomes.Load(q_2.kind*224+116)), asfloat(genomes.Load(q_2.kind*224+120)), asfloat(genomes.Load(q_2.kind*224+124)), asfloat(genomes.Load(q_2.kind*224+128)), asfloat(genomes.Load(q_2.kind*224+132)), asfloat(genomes.Load(q_2.kind*224+136)), asfloat(genomes.Load(q_2.kind*224+140)), asfloat(genomes.Load(q_2.kind*224+144)), asfloat(genomes.Load(q_2.kind*224+148)), asfloat(genomes.Load(q_2.kind*224+152)), asuint(genomes.Load(q_2.kind*224+156)), asuint(genomes.Load(q_2.kind*224+160)), asuint(genomes.Load(q_2.kind*224+164)), asfloat(genomes.Load(q_2.kind*224+168)), asuint(genomes.Load(q_2.kind*224+172)), asfloat(genomes.Load(q_2.kind*224+176)), asfloat(genomes.Load(q_2.kind*224+180)), asfloat(genomes.Load(q_2.kind*224+184)), asfloat(genomes.Load(q_2.kind*224+188)), asfloat(genomes.Load4(q_2.kind*224+192)), asfloat(genomes.Load4(q_2.kind*224+208)));
    if ((g_3.adhesion > 0.15)) {
        if (!((g_3.dev.x >= 2147483648u))) {
            const bool _e21 = tailCell(g_3, q_2.info);
            local_27 = _e21;
        } else {
            local_27 = true;
        }
        bool _e23 = local_27;
        local_26 = _e23;
    } else {
        local_26 = false;
    }
    bool _e25 = local_26;
    return _e25;
}

uint treeMom(uint x_7)
{
    bool local_28 = (bool)0;
    bool local_29 = (bool)0;
    float2 d_3 = (float2)0;

    const uint2 _e1 = bondsOf(x_7);
    uint m_2 = _e1.x;
    uint _e5 = sim.count;
    if (!((m_2 >= _e5))) {
        local_28 = (m_2 == x_7);
    } else {
        local_28 = true;
    }
    bool _e12 = local_28;
    if (!(_e12)) {
        uint _e19 = asuint(sortedFull.Load(16+m_2*40));
        uint _e23 = asuint(sortedFull.Load(16+x_7*40));
        local_29 = (_e19 != _e23);
    } else {
        local_29 = true;
    }
    bool _e26 = local_29;
    if (_e26) {
        return NONE;
    }
    float2 _e31 = asfloat(sortedFull.Load2(0+m_2*40));
    float2 _e35 = asfloat(sortedFull.Load2(0+x_7*40));
    d_3 = (_e31 - _e35);
    float2 _e38 = d_3;
    float2 _e41 = sim.world;
    float2 _e42 = d_3;
    float2 _e45 = sim.world;
    d_3 = (_e38 - (_e41 * round((_e42 / _e45))));
    float2 _e50 = d_3;
    float2 _e51 = d_3;
    if ((dot(_e50, _e51) > 0.275625)) {
        return NONE;
    }
    return m_2;
}

uint treeKid(uint x_8, uint k_7)
{
    bool local_30 = (bool)0;
    bool local_31 = (bool)0;

    const uint _e2 = backN(x_8);
    if ((k_7 >= _e2)) {
        return NONE;
    }
    const uint _e7 = backOf(x_8, (1u + k_7));
    uint _e10 = sim.count;
    if (!((_e7 >= _e10))) {
        local_30 = (_e7 == x_8);
    } else {
        local_30 = true;
    }
    bool _e17 = local_30;
    if (!(_e17)) {
        const uint _e21 = treeMom(_e7);
        local_31 = (_e21 != x_8);
    } else {
        local_31 = true;
    }
    bool _e24 = local_31;
    if (_e24) {
        return NONE;
    }
    return _e7;
}

float2 treePos(uint x_9)
{
    bool local_32 = (bool)0;

    if (SUBSTEP) {
        uint _e5 = subK;
        local_32 = (_e5 > 0u);
    } else {
        local_32 = false;
    }
    bool _e9 = local_32;
    if (_e9) {
        const bool _e10 = subMoved(x_9);
        if (_e10) {
            uint _e12 = subK;
            const float4 _e13 = subState(x_9, _e12);
            return _e13.xy;
        }
        float2 _e18 = asfloat(sortedFull.Load2(0+x_9*40));
        float2 _e22 = asfloat(sortedFull.Load2(8+x_9*40));
        uint _e24 = subK;
        float _e28 = sim.dt;
        uint _e32 = sim.ticks;
        return (_e18 + (_e22 * ((float(_e24) * _e28) / float(_e32))));
    }
    float2 _e40 = asfloat(sortedFull.Load2(0+x_9*40));
    return _e40;
}

float2 treeVel(uint x_10)
{
    bool local_33 = (bool)0;
    bool local_34 = (bool)0;

    if (SUBSTEP) {
        uint _e5 = subK;
        local_33 = (_e5 > 0u);
    } else {
        local_33 = false;
    }
    bool _e9 = local_33;
    if (_e9) {
        const bool _e12 = subMoved(x_10);
        local_34 = _e12;
    } else {
        local_34 = false;
    }
    bool _e14 = local_34;
    if (_e14) {
        uint _e16 = subK;
        const float4 _e17 = subState(x_10, _e16);
        return _e17.zw;
    }
    float2 _e22 = asfloat(sortedFull.Load2(8+x_10*40));
    return _e22;
}

float2 treeRel(uint a, uint b)
{
    float2 d_4 = (float2)0;

    const float2 _e2 = treePos(b);
    const float2 _e3 = treePos(a);
    d_4 = (_e2 - _e3);
    float2 _e6 = d_4;
    float2 _e9 = sim.world;
    float2 _e10 = d_4;
    float2 _e13 = sim.world;
    d_4 = (_e6 - (_e9 * round((_e10 / _e13))));
    float2 _e18 = d_4;
    return _e18;
}

uint treeArm(uint x_11)
{
    uint best = NONE;
    uint bestId = NONE;
    uint k_8 = 0u;
    bool local_35 = (bool)0;

    const uint _e1 = treeMom(x_11);
    if ((_e1 != NONE)) {
        return _e1;
    }
    uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
        loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e32 = k_8;
            k_8 = (_e32 + 1u);
        }
        loop_init_1 = false;
        uint _e10 = k_8;
        if ((_e10 < 3u)) {
        } else {
            break;
        }
        {
            uint _e13 = k_8;
            const uint _e14 = treeKid(x_11, _e13);
            if ((_e14 != NONE)) {
                uint _e22 = asuint(sortedFull.Load(28+_e14*40));
                uint _e23 = bestId;
                local_35 = (_e22 < _e23);
            } else {
                local_35 = false;
            }
            bool _e26 = local_35;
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

float turnOfCell(Grow gr_2, uint x_12)
{
    Particle q_3 = ConstructParticle(asfloat(sortedFull.Load2(x_12*40+0)), asfloat(sortedFull.Load2(x_12*40+8)), asuint(sortedFull.Load(x_12*40+16)), asfloat(sortedFull.Load(x_12*40+20)), asfloat(sortedFull.Load(x_12*40+24)), asuint(sortedFull.Load(x_12*40+28)), asuint(sortedFull.Load(x_12*40+32)), asuint(sortedFull.Load(x_12*40+36)));
    const uint _e6 = turnOf(q_3.info);
    const uint _e8 = genOf(q_3.info);
    const float _e9 = turnAngle(gr_2, _e6, _e8);
    return _e9;
}

float4 bendAt(Grow gr_3, uint m, uint a_1, uint b_1)
{
    float e = (float)0;

    const float2 _e4 = treeRel(m, a_1);
    const float2 _e5 = treeRel(m, b_1);
    const float _e6 = turnOfCell(gr_3, b_1);
    const float _e7 = turnOfCell(gr_3, a_1);
    const float _e9 = turnOfCell(gr_3, b_1);
    const uint _e12 = treeMom(m);
    float want = ((a_1 == _e12) ? (3.1415927 + _e9) : (_e6 - _e7));
    const float _e23 = atan2z(((_e4.x * _e5.y) - (_e4.y * _e5.x)), dot(_e4, _e5));
    e = (_e23 - want);
    float _e26 = e;
    float _e27 = e;
    e = (_e26 - (6.2831855 * round((_e27 / 6.2831855))));
    float _e34 = e;
    float s_2 = ((_e34 * length(_e4)) * length(_e5));
    return float4((float2(-(_e4.y), _e4.x) * (s_2 / max(dot(_e4, _e4), 1e-8))), (float2(_e5.y, -(_e5.x)) * (s_2 / max(dot(_e5, _e5), 1e-8))));
}

float2 bendOn(uint i_8, Grow gr_4)
{
    float2 F = (0.0).xx;
    uint k_9 = 0u;
    bool local_36 = (bool)0;
    uint k2_ = (uint)0;
    bool local_37 = (bool)0;
    uint k_10 = 0u;
    bool local_38 = (bool)0;

    const uint _e5 = treeArm(i_8);
    const uint _e6 = treeMom(i_8);
    uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
    bool loop_init_2 = true;
    while(true) {
        if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
        loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
        if (!loop_init_2) {
            uint _e46 = k_9;
            k_9 = (_e46 + 1u);
        }
        loop_init_2 = false;
        uint _e9 = k_9;
        if ((_e9 < 3u)) {
        } else {
            break;
        }
        {
            uint _e12 = k_9;
            const uint _e13 = treeKid(i_8, _e12);
            if ((_e13 == NONE)) {
                continue;
            }
            if ((_e5 != NONE)) {
                local_36 = (_e13 != _e5);
            } else {
                local_36 = false;
            }
            bool _e22 = local_36;
            if (_e22) {
                const float4 _e23 = bendAt(gr_4, i_8, _e5, _e13);
                float2 _e24 = F;
                F = (_e24 - (_e23.xy + _e23.zw));
            }
            k2_ = 0u;
            uint2 loop_bound_4 = uint2(4294967295u, 4294967295u);
            bool loop_init_3 = true;
            while(true) {
                if (all(loop_bound_4 == uint2(0u, 0u))) { break; }
                loop_bound_4 -= uint2(loop_bound_4.y == 0u, 1u);
                if (!loop_init_3) {
                    uint _e43 = k2_;
                    k2_ = (_e43 + 1u);
                }
                loop_init_3 = false;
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
                        const float4 _e39 = bendAt(gr_4, _e13, i_8, _e35);
                        F = (_e38 + _e39.xy);
                    }
                }
            }
        }
    }
    if ((_e6 != NONE)) {
        const bool _e52 = treeCellAt(_e6);
        local_37 = _e52;
    } else {
        local_37 = false;
    }
    bool _e54 = local_37;
    if (_e54) {
        const uint _e55 = treeArm(_e6);
        if ((_e55 != i_8)) {
            float2 _e57 = F;
            const float4 _e58 = bendAt(gr_4, _e6, _e55, i_8);
            F = (_e57 + _e58.zw);
        } else {
            uint2 loop_bound_5 = uint2(4294967295u, 4294967295u);
            bool loop_init_4 = true;
            while(true) {
                if (all(loop_bound_5 == uint2(0u, 0u))) { break; }
                loop_bound_5 -= uint2(loop_bound_5.y == 0u, 1u);
                if (!loop_init_4) {
                    uint _e80 = k_10;
                    k_10 = (_e80 + 1u);
                }
                loop_init_4 = false;
                uint _e63 = k_10;
                if ((_e63 < 3u)) {
                } else {
                    break;
                }
                {
                    uint _e66 = k_10;
                    const uint _e67 = treeKid(_e6, _e66);
                    if ((_e67 != NONE)) {
                        local_38 = (_e67 != i_8);
                    } else {
                        local_38 = false;
                    }
                    bool _e74 = local_38;
                    if (_e74) {
                        float2 _e75 = F;
                        const float4 _e76 = bendAt(gr_4, _e6, i_8, _e67);
                        F = (_e75 + _e76.xy);
                    }
                }
            }
        }
    }
    float2 _e82 = F;
    return _e82;
}

float beatSpeed(Grow gr_5, float size_1, uint gen_1, float t, float ph)
{
    return ((min((((gr_5.beat.x * 0.96) * gr_5.beat.y) / max(gr_5.beat.z, 0.05)), 4.0) * size_1) * cos((((gr_5.beat.y * t) + ph) - (gr_5.beat.z * float(gen_1)))));
}

int naga_neg(int val) {
    return asint(-asuint(val));
}

float beatFold(float w)
{
    bool local_39 = (bool)0;

    uint b_3 = asuint((abs(w) / 6.2831855));
    int k_13 = asint(asuint(int(135)) - asuint(int((b_3 >> 23u))));
    if (!((k_13 <= int(0)))) {
        local_39 = (k_13 >= int(32));
    } else {
        local_39 = true;
    }
    bool _e18 = local_39;
    if (_e18) {
        return 0.0;
    }
    uint m_3 = ((b_3 & 8388607u) | 8388608u);
    uint _e30 = sim.wraps.x;
    return ((float(sign(w)) * 6.2831855) * ldexp(float(((m_3 * _e30) & ((1u << uint(k_13)) - 1u))), naga_neg(k_13)));
}

float treeDeg(uint x_13)
{
    bool local_40 = (bool)0;

    const uint2 _e1 = bondsOf(x_13);
    uint m_4 = _e1.x;
    const uint _e3 = backN(x_13);
    uint _e7 = sim.count;
    if ((m_4 < _e7)) {
        local_40 = (m_4 != x_13);
    } else {
        local_40 = false;
    }
    bool _e13 = local_40;
    return max(2.0, (float(_e3) + float(_e13)));
}

float2 beatPull(uint i_9, Grow gr_6, float size_2, float2 vD, float fr0_)
{
    float2 dv = (0.0).xx;
    uint k_11 = 0u;
    bool local_41 = (bool)0;
    bool local_42 = (bool)0;
    float slack = (float)0;

    uint info_8 = asuint(sortedFull.Load(36+i_9*40));
    float _e11 = sim.time;
    float _e14 = sim.dt;
    float _e20 = sim.time;
    float _e23 = sim.dt;
    uint _e26 = subK;
    float _e32 = sim.dt;
    uint _e36 = sim.ticks;
    float tm = (SUBSTEP ? ((_e20 - _e23) + (((float(_e26) + 0.5) * _e32) / float(_e36))) : (_e11 - (0.5 * _e14)));
    const uint _e42 = orderOf(info_8);
    float tg = ((_e42 == 2u) ? 1.3 : 1.0);
    const float _e50 = beatFold(gr_6.beat.y);
    const uint _e51 = genOf(info_8);
    const float _e52 = beatSpeed(gr_6, size_2, _e51, tm, _e50);
    float si = (_e52 * tg);
    const float _e54 = treeDeg(i_9);
    const float2 _e55 = treeVel(i_9);
    uint2 loop_bound_6 = uint2(4294967295u, 4294967295u);
    bool loop_init_5 = true;
    while(true) {
        if (all(loop_bound_6 == uint2(0u, 0u))) { break; }
        loop_bound_6 -= uint2(loop_bound_6.y == 0u, 1u);
        if (!loop_init_5) {
            uint _e155 = k_11;
            k_11 = (_e155 + 1u);
        }
        loop_init_5 = false;
        uint _e61 = k_11;
        if ((_e61 < 4u)) {
        } else {
            break;
        }
        {
            uint _e64 = k_11;
            const uint _e67 = treeKid(i_9, (_e64 - 1u));
            const uint _e68 = treeMom(i_9);
            uint _e69 = k_11;
            uint j_3 = ((_e69 == 0u) ? _e68 : _e67);
            if (!((j_3 == NONE))) {
                uint _e78 = k_11;
                if ((_e78 == 0u)) {
                    const bool _e83 = treeCellAt(j_3);
                    local_42 = !(_e83);
                } else {
                    local_42 = false;
                }
                bool _e86 = local_42;
                local_41 = _e86;
            } else {
                local_41 = true;
            }
            bool _e88 = local_41;
            if (_e88) {
                continue;
            }
            const float2 _e89 = treeRel(i_9, j_3);
            const float2 _e90 = treeRel(j_3, i_9);
            uint _e91 = k_11;
            float2 a_2 = ((_e91 == 0u) ? _e90 : _e89);
            float2 n_1 = (float2(-(a_2.y), a_2.x) / (max(length(a_2), 1e-6)).xx);
            uint _e107 = asuint(sortedFull.Load(36+j_3*40));
            const uint _e108 = genOf(_e107);
            const float _e109 = beatSpeed(gr_6, size_2, _e108, tm, _e50);
            float sj = (_e109 * tg);
            slack = smoothstep(1.6, 1.3, (length(a_2) / (0.153 * size_2)));
            float _e119 = slack;
            const float _e120 = willOf(info_8);
            uint _e124 = asuint(sortedFull.Load(36+j_3*40));
            const float _e125 = willOf(_e124);
            slack = (_e119 * (0.5 * (_e120 + _e125)));
            const float2 _e130 = treeVel(j_3);
            float2 u_2 = float2(n_1.y, -(n_1.x));
            float2 _e135 = dv;
            float _e139 = slack;
            const float _e148 = treeDeg(j_3);
            dv = (_e135 + (((n_1 * (dot((_e130 - _e55), n_1) + ((si - sj) * _e139))) + (u_2 * dot(((_e130 * fr0_) - vD), u_2))) * (2.0 / max(_e54, _e148))));
        }
    }
    float2 _e157 = dv;
    return (_e157 * 0.25);
}

uint backAt(uint i_10, uint k_12, Particle p_9, uint n1_, uint n2_1)
{
    bool local_43 = (bool)0;

    const uint _e7 = backOf(i_10, (1u + k_12));
    const uint _e8 = keepBond(i_10, _e7, p_9);
    if (!((_e8 == n1_))) {
        local_43 = (_e8 == n2_1);
    } else {
        local_43 = true;
    }
    bool _e16 = local_43;
    return (_e16 ? NONE : _e8);
}

[numthreads(128, 1, 1)]
void bodyTick(uint3 gid : SV_DispatchThreadID)
{
    uint i = NONE;
    bool local = (bool)0;
    float2 pos = (float2)0;
    float2 vel = (float2)0;
    float2 across = (0.0).xx;
    uint n2_ = (uint)0;
    float2 bondF = (0.0).xx;
    float2 baseB = (0.0).xx;
    uint k = 0u;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    uint k_1 = 0u;
    uint k_2 = 0u;

    uint _e4 = subTick;
    if ((_e4 == 0u)) {
        uint _e10 = asuint(livingList.Load(gid.x*4));
        i = _e10;
        uint _e11 = i;
        if (!((_e11 == NONE))) {
            uint _e17 = i;
            const bool _e18 = subMoved(_e17);
            local = !(_e18);
        } else {
            local = true;
        }
        bool _e21 = local;
        if (_e21) {
            return;
        }
        uint _e27; subL.InterlockedAdd(0, 1u, _e27);
        uint _e30 = i;
        { uint dummy = 0; subL.InterlockedExchange((1u + _e27)*4, _e30, dummy); }
    } else {
        uint _e34; subL.InterlockedOr(0, 0, _e34);
        if ((gid.x >= _e34)) {
            return;
        }
        uint _e41; subL.InterlockedOr((1u + gid.x)*4, 0, _e41);
        i = _e41;
    }
    uint _e44 = subTick;
    subK = _e44;
    float _e47 = sim.dt;
    uint _e50 = sim.ticks;
    float h_1 = (_e47 / float(_e50));
    uint _e54 = i;
    Particle p_10 = ConstructParticle(asfloat(sortedFull.Load2(_e54*40+0)), asfloat(sortedFull.Load2(_e54*40+8)), asuint(sortedFull.Load(_e54*40+16)), asfloat(sortedFull.Load(_e54*40+20)), asfloat(sortedFull.Load(_e54*40+24)), asuint(sortedFull.Load(_e54*40+28)), asuint(sortedFull.Load(_e54*40+32)), asuint(sortedFull.Load(_e54*40+36)));
    Genome g_4 = ConstructGenome(Constructarray3_uint4_(asuint(genomes.Load4(p_10.kind*224+0+0)), asuint(genomes.Load4(p_10.kind*224+0+16)), asuint(genomes.Load4(p_10.kind*224+0+32))), asuint(genomes.Load4(p_10.kind*224+48)), asfloat(genomes.Load(p_10.kind*224+64)), asfloat(genomes.Load(p_10.kind*224+68)), asfloat(genomes.Load(p_10.kind*224+72)), asfloat(genomes.Load(p_10.kind*224+76)), asfloat(genomes.Load(p_10.kind*224+80)), asfloat(genomes.Load(p_10.kind*224+84)), asfloat(genomes.Load(p_10.kind*224+88)), asfloat(genomes.Load(p_10.kind*224+92)), asfloat(genomes.Load(p_10.kind*224+96)), asfloat(genomes.Load(p_10.kind*224+100)), asfloat(genomes.Load(p_10.kind*224+104)), asfloat(genomes.Load(p_10.kind*224+108)), asfloat(genomes.Load(p_10.kind*224+112)), asfloat(genomes.Load(p_10.kind*224+116)), asfloat(genomes.Load(p_10.kind*224+120)), asfloat(genomes.Load(p_10.kind*224+124)), asfloat(genomes.Load(p_10.kind*224+128)), asfloat(genomes.Load(p_10.kind*224+132)), asfloat(genomes.Load(p_10.kind*224+136)), asfloat(genomes.Load(p_10.kind*224+140)), asfloat(genomes.Load(p_10.kind*224+144)), asfloat(genomes.Load(p_10.kind*224+148)), asfloat(genomes.Load(p_10.kind*224+152)), asuint(genomes.Load(p_10.kind*224+156)), asuint(genomes.Load(p_10.kind*224+160)), asuint(genomes.Load(p_10.kind*224+164)), asfloat(genomes.Load(p_10.kind*224+168)), asuint(genomes.Load(p_10.kind*224+172)), asfloat(genomes.Load(p_10.kind*224+176)), asfloat(genomes.Load(p_10.kind*224+180)), asfloat(genomes.Load(p_10.kind*224+184)), asfloat(genomes.Load(p_10.kind*224+188)), asfloat(genomes.Load4(p_10.kind*224+192)), asfloat(genomes.Load4(p_10.kind*224+208)));
    const Grow _e62 = growAt(g_4, p_10.info);
    uint _e63 = i;
    const uint _e64 = subAt(_e63);
    const float4 _e65 = subWords(_e64);
    const float4 _e68 = subWords((_e64 + 4u));
    uint _e69 = i;
    const float2 _e70 = treePos(_e69);
    pos = _e70;
    uint _e72 = i;
    const float2 _e73 = treeVel(_e72);
    vel = _e73;
    float drag = (g_4.drag * lerp(1.0, 0.1, smoothstep(0.35, 0.1, g_4.advect)));
    float fr0_1 = pow(0.5, (h_1 / drag));
    float frX = pow(0.5, ((h_1 * 5.0) / drag));
    uint _e95 = i;
    const uint _e96 = treeArm(_e95);
    if ((_e96 != NONE)) {
        uint _e99 = i;
        const float2 _e100 = treeRel(_e99, _e96);
        across = (float2(-(_e100.y), _e100.x) / (max(length(_e100), 1e-6)).xx);
    }
    float2 _e110 = vel;
    float2 _e112 = across;
    float2 _e113 = vel;
    float2 _e114 = across;
    float2 vD_1 = ((_e110 * fr0_1) - (_e112 * (dot(_e113, _e114) * (fr0_1 - frX))));
    uint _e127 = asuint(bondsNow.Load((_e64 + 8u)*4));
    vel = (((vD_1 + (_e65.xy * h_1)) * asfloat(_e127)) + _e68.zw);
    const uint _e133 = roleOf(p_10.info);
    uint _e134 = i;
    const uint2 _e135 = bondsOf(_e134);
    uint _e136 = i;
    const uint _e138 = keepBond(_e136, _e135.x, p_10);
    uint _e139 = i;
    const uint _e141 = keepBond(_e139, _e135.y, p_10);
    n2_ = _e141;
    uint _e143 = n2_;
    if ((_e143 == _e138)) {
        n2_ = NONE;
    }
    uint2 loop_bound_7 = uint2(4294967295u, 4294967295u);
    bool loop_init_6 = true;
    while(true) {
        if (all(loop_bound_7 == uint2(0u, 0u))) { break; }
        loop_bound_7 -= uint2(loop_bound_7.y == 0u, 1u);
        if (!loop_init_6) {
            uint _e197 = k;
            k = (_e197 + 1u);
        }
        loop_init_6 = false;
        uint _e154 = k;
        if ((_e154 < 2u)) {
        } else {
            break;
        }
        {
            uint _e157 = n2_;
            uint _e158 = k;
            uint j_4 = ((_e158 == 0u) ? _e138 : _e157);
            if ((j_4 == NONE)) {
                continue;
            }
            uint _e164 = i;
            const float2 _e165 = treeRel(_e164, j_4);
            float l_3 = length(_e165);
            const float _e169 = restTo(j_4, g_4.size, _e133, 1.0);
            float2 f1_ = (_e165 * ((l_3 - _e169) / max(l_3, 0.0001)));
            float2 _e175 = bondF;
            uint _e176 = i;
            const bool _e177 = holdsBack(j_4, _e176);
            bondF = (_e175 + (f1_ * float(_e177)));
            uint _e181 = k;
            if ((_e181 == 0u)) {
                const bool _e187 = tailCell(g_4, p_10.info);
                local_1 = _e187;
            } else {
                local_1 = false;
            }
            bool _e189 = local_1;
            if (_e189) {
                const bool _e192 = treeCellAt(j_4);
                local_2 = !(_e192);
            } else {
                local_2 = false;
            }
            bool _e195 = local_2;
            if (_e195) {
                baseB = f1_;
            }
        }
    }
    uint2 loop_bound_8 = uint2(4294967295u, 4294967295u);
    bool loop_init_7 = true;
    while(true) {
        if (all(loop_bound_8 == uint2(0u, 0u))) { break; }
        loop_bound_8 -= uint2(loop_bound_8.y == 0u, 1u);
        if (!loop_init_7) {
            uint _e225 = k_1;
            k_1 = (_e225 + 1u);
        }
        loop_init_7 = false;
        uint _e201 = k_1;
        uint _e202 = i;
        const uint _e203 = backN(_e202);
        if ((_e201 < _e203)) {
        } else {
            break;
        }
        {
            uint _e205 = i;
            uint _e206 = k_1;
            uint _e207 = n2_;
            const uint _e208 = backAt(_e205, _e206, p_10, _e138, _e207);
            if ((_e208 == NONE)) {
                continue;
            }
            uint _e211 = i;
            const float2 _e212 = treeRel(_e211, _e208);
            float l_4 = length(_e212);
            float2 _e214 = bondF;
            const float _e217 = restTo(_e208, g_4.size, _e133, 1.0);
            bondF = (_e214 + (_e212 * ((l_4 - _e217) / max(l_4, 0.0001))));
        }
    }
    float2 _e227 = vel;
    float2 _e228 = bondF;
    float2 _e229 = baseB;
    float2 _e233 = baseB;
    uint _e235 = i;
    const float2 _e236 = bendOn(_e235, _e62);
    vel = (_e227 + (((((_e228 - _e229) * 3.0) + _e233) + (_e236 * 2.0)) * ((g_4.adhesion * 60.0) * h_1)));
    float2 _e246 = vel;
    uint _e247 = i;
    const float2 _e249 = beatPull(_e247, _e62, g_4.size, vD_1, fr0_1);
    vel = (_e246 + _e249);
    uint _e255 = asuint(bondsNow.Load((_e64 + 9u)*4));
    if ((_e255 != 0u)) {
        float2 _e258 = vel;
        vel = ((_e258 * exp((-6.0 * h_1))) + (_e68.xy * h_1));
    }
    float2 _e266 = vel;
    float sp = length(_e266);
    float _e270 = sim.maxSpeed;
    if ((sp > _e270)) {
        float2 _e272 = vel;
        float _e275 = sim.maxSpeed;
        vel = (_e272 * (_e275 / sp));
    }
    float2 _e278 = pos;
    float2 _e279 = vel;
    pos = (_e278 + ((_e279 + _e65.zw) * h_1));
    float2 _e284 = pos;
    float2 _e286 = pos;
    const float2 _e287 = suckFlow(p_10.id, _e286, h_1);
    pos = (_e284 + _e287);
    float2 _e289 = pos;
    const float2 _e290 = handPush(_e289);
    if (any((_e290 != (0.0).xx))) {
        float2 _e295 = pos;
        pos = (_e295 + _e290);
        float2 _e297 = vel;
        float2 _e299 = vel;
        vel = (_e297 + (normalize(_e290) * max(0.0, (1.0 - dot(_e299, normalize(_e290))))));
    }
    const bool _e309 = inIce(p_10.pos);
    if (_e309) {
        pos = p_10.pos;
        vel = (0.0).xx;
    }
    uint _e314 = subK;
    uint _e319 = sim.ticks;
    if (((_e314 + 1u) < _e319)) {
        float2 _e321 = pos;
        float2 _e322 = vel;
        uint4 w_5 = asuint(float4(_e321, _e322));
        uint _e325 = i;
        uint _e327 = subK;
        const uint _e330 = subSlot(_e325, (_e327 + 1u));
        uint2 loop_bound_9 = uint2(4294967295u, 4294967295u);
        bool loop_init_8 = true;
        while(true) {
            if (all(loop_bound_9 == uint2(0u, 0u))) { break; }
            loop_bound_9 -= uint2(loop_bound_9.y == 0u, 1u);
            if (!loop_init_8) {
                uint _e343 = k_2;
                k_2 = (_e343 + 1u);
            }
            loop_init_8 = false;
            uint _e333 = k_2;
            if ((_e333 < 4u)) {
            } else {
                break;
            }
            {
                uint _e337 = k_2;
                uint _e340 = k_2;
                bondsNow.Store((_e330 + _e337)*4, asuint(w_5[min(uint(_e340), 3u)]));
            }
        }
        return;
    } else {
        uint _e346 = i;
        float2 _e349 = pos;
        const float2 _e350 = wrapPos(_e349);
        parts.Store2(0+_e346*40, asuint(_e350));
        uint _e352 = i;
        float2 _e355 = vel;
        parts.Store2(8+_e352*40, asuint(_e355));
        return;
    }
}
