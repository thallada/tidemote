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

static const uint FIRST_LIFE = 5u;
static const uint SILT = 0u;
static const uint NONE = 4294967295u;
static const uint MAX_CELLS = 524288u;
static const uint HAND_WORDS = 38732u;
static const uint PIPE_SP = 64u;
static const uint H_IN = 4097u;
static const uint H_CELLS = 7817u;
static const uint H_IDS = 26249u;
static const uint PIPE_IDS = 64u;
static const uint H_OUT = 30473u;
static const uint PIPE_MAX = 2048u;
static const uint NOTE_WORDS = 16388u;
static const uint HEAT_ACC_WORDS = 1048644u;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer parts : register(u1);
RWByteAddressBuffer intent : register(u9);
RWByteAddressBuffer ledger : register(u11);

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

uint pcg(uint v)
{
    uint s_2 = ((v * 747796405u) + 2891336453u);
    uint w = (((s_2 >> ((s_2 >> 28u) + 4u)) ^ s_2) * 277803737u);
    return ((w >> 22u) ^ w);
}

float rnd(inout uint s_1)
{
    uint _e1 = s_1;
    const uint _e2 = pcg(_e1);
    s_1 = _e2;
    uint _e3 = s_1;
    return (float((_e3 >> 8u)) / 16777216.0);
}

float2 wrapPos(float2 p_1)
{
    float2 _e3 = sim.world;
    float2 _e6 = sim.world;
    return (p_1 - (_e3 * floor((p_1 / _e6))));
}

uint newId()
{
    uint id = (uint)0;

    uint _e3; ledger.InterlockedAdd(0, 1u, _e3);
    id = _e3;
    uint _e5 = id;
    if ((_e5 == NONE)) {
        uint _e11; ledger.InterlockedAdd(0, 1u, _e11);
        id = _e11;
    }
    uint _e12 = id;
    return _e12;
}

typedef float ret_Constructarray6_float_[6];
ret_Constructarray6_float_ Constructarray6_float_(float arg0, float arg1, float arg2, float arg3, float arg4, float arg5) {
    float ret[6] = { arg0, arg1, arg2, arg3, arg4, arg5 };
    return ret;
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
void injectCells(uint3 gid : SV_DispatchThreadID)
{
    Particle p = (Particle)0;
    uint q = 0u;
    bool local = (bool)0;
    uint s = (uint)0;

    uint i = gid.x;
    uint _e4 = sim.count;
    if ((i >= _e4)) {
        return;
    }
    Particle _e8 = ConstructParticle(asfloat(parts.Load2(i*40+0)), asfloat(parts.Load2(i*40+8)), asuint(parts.Load(i*40+16)), asfloat(parts.Load(i*40+20)), asfloat(parts.Load(i*40+24)), asuint(parts.Load(i*40+28)), asuint(parts.Load(i*40+32)), asuint(parts.Load(i*40+36)));
    p = _e8;
    const uint _e10 = handAt();
    uint ni; ledger.InterlockedOr(((_e10 + H_IN) + 5u)*4, 0, ni);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e49 = q;
            q = (_e49 + 1u);
        }
        loop_init = false;
        uint _e20 = q;
        if ((_e20 < ni)) {
        } else {
            break;
        }
        {
            uint _e23 = p.id;
            uint _e27 = q;
            uint _e30; ledger.InterlockedOr(((_e10 + H_IDS) + _e27)*4, 0, _e30);
            if ((_e23 == _e30)) {
                uint _e35 = p.kind;
                local = (_e35 >= FIRST_LIFE);
            } else {
                local = false;
            }
            bool _e39 = local;
            if (_e39) {
                uint _e45 = q;
                { uint dummy = 0; ledger.InterlockedExchange((((_e10 + H_IDS) + PIPE_IDS) + _e45)*4, i, dummy); }
            }
        }
    }
    uint _e52 = p.kind;
    if ((_e52 != SILT)) {
        return;
    }
    uint n; ledger.InterlockedOr((_e10 + H_IN)*4, 0, n);
    uint _e66; ledger.InterlockedOr(((_e10 + H_IN) + 3u)*4, 0, _e66);
    uint _e74; ledger.InterlockedOr(((_e10 + H_IN) + 4u)*4, 0, _e74);
    float2 at = float2(asfloat(_e66), asfloat(_e74));
    uint _e83; ledger.InterlockedOr(((_e10 + H_IN) + 2u)*4, 0, _e83);
    float take = asfloat(_e83);
    uint _e86 = p.id;
    uint _e89 = sim.frame;
    uint _e94 = sim.seed;
    const uint _e96 = pcg(((_e89 * 2654435761u) + _e94));
    const uint _e98 = pcg((_e86 ^ _e96));
    s = _e98;
    const float _e100 = rnd(s);
    if ((_e100 >= take)) {
        return;
    }
    uint _e107; ledger.InterlockedAdd((_e10 + H_OUT)*4, 1u, _e107);
    if ((_e107 >= n)) {
        return;
    }
    uint c = ((_e10 + H_CELLS) + (_e107 * 9u));
    uint _e121; ledger.InterlockedOr(c*4, 0, _e121);
    uint slot; ledger.InterlockedOr((((_e10 + H_OUT) + 1u) + _e121)*4, 0, slot);
    { uint dummy_1 = 0; ledger.InterlockedExchange(((((_e10 + H_OUT) + 1u) + PIPE_SP) + _e107)*4, ((slot == NONE) ? NONE : i), dummy_1); }
    if ((slot == NONE)) {
        return;
    }
    uint _e144; ledger.InterlockedOr((c + 1u)*4, 0, _e144);
    uint _e150; ledger.InterlockedOr((c + 2u)*4, 0, _e150);
    uint _e156; ledger.InterlockedOr((c + 3u)*4, 0, _e156);
    uint _e162; ledger.InterlockedOr((c + 4u)*4, 0, _e162);
    uint _e168; ledger.InterlockedOr((c + 5u)*4, 0, _e168);
    uint _e174; ledger.InterlockedOr((c + 6u)*4, 0, _e174);
    float w_1[6] = Constructarray6_float_(asfloat(_e144), asfloat(_e150), asfloat(_e156), asfloat(_e162), asfloat(_e168), asfloat(_e174));
    const float2 _e182 = wrapPos((at + float2(w_1[0], w_1[1])));
    p.pos = _e182;
    p.vel = float2(w_1[2], w_1[3]);
    p.kind = slot;
    p.energy = w_1[4];
    p.age = w_1[5];
    uint _e197; ledger.InterlockedOr((c + 7u)*4, 0, _e197);
    p.col = _e197;
    uint _e203; ledger.InterlockedOr((c + 8u)*4, 0, _e203);
    p.info = _e203;
    const uint _e205 = newId();
    p.id = _e205;
    intent.Store(8+i*16, asuint(NONE));
    intent.Store(12+i*16, asuint(NONE));
    uint _e226 = p.id;
    { uint dummy_2 = 0; ledger.InterlockedExchange((((((_e10 + H_OUT) + 1u) + PIPE_SP) + PIPE_MAX) + _e107)*4, _e226, dummy_2); }
    Particle _e229 = p;
    {
        Particle _value2 = _e229;
        parts.Store2(i*40+0, asuint(_value2.pos));
        parts.Store2(i*40+8, asuint(_value2.vel));
        parts.Store(i*40+16, asuint(_value2.kind));
        parts.Store(i*40+20, asuint(_value2.energy));
        parts.Store(i*40+24, asuint(_value2.age));
        parts.Store(i*40+28, asuint(_value2.id));
        parts.Store(i*40+32, asuint(_value2.col));
        parts.Store(i*40+36, asuint(_value2.info));
    }
    return;
}
