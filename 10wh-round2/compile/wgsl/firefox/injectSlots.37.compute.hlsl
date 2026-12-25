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
static const uint NONE = 4294967295u;
static const uint MAX_CELLS = 524288u;
static const uint META_SLOT = 16u;
static const uint SPL_WORDS = 22529u;
static const uint SPL_CAUSE = 1025u;
static const uint SPL_NC = 8u;
static const uint HAND_WORDS = 38732u;
static const uint NOTE_WORDS = 16388u;
static const uint HEAT_ACC_WORDS = 1048644u;
static const uint H_IN = 4097u;
static const uint H_SP = 4105u;
static const uint H_OUT = 30473u;
static const uint G_WORDS = 56u;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer ledger : register(u11);
RWByteAddressBuffer genomeWords : register(u23);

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

uint pcg(uint v)
{
    uint s_2 = ((v * 747796405u) + 2891336453u);
    uint w_1 = (((s_2 >> ((s_2 >> 28u) + 4u)) ^ s_2) * 277803737u);
    return ((w_1 >> 22u) ^ w_1);
}

bool claimed(uint a, uint v_1)
{
    _atomic_compare_exchange_result_Uint_4_ _e5; ledger.InterlockedCompareExchange(a*4, 0u, v_1, _e5.old_value);
    _e5.exchanged = (_e5.old_value == 0u);
    return _e5.exchanged;
}

bool claimSlot(uint k_1)
{
    uint c = 0u;

    const bool _e4 = claimed((META_SLOT + k_1), 1u);
    if (!(_e4)) {
        return false;
    }
    const uint _e7 = splBase();
    uint o = ((_e7 + SPL_CAUSE) + (k_1 * SPL_NC));
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e24 = c;
            c = (_e24 + 1u);
        }
        loop_init = false;
        uint _e15 = c;
        if ((_e15 < SPL_NC)) {
        } else {
            break;
        }
        {
            uint _e19 = c;
            { uint dummy = 0; ledger.InterlockedExchange((o + _e19)*4, 0u, dummy); }
        }
    }
    return true;
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint allocSlot(inout uint s_1)
{
    uint t = 0u;

    uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e15 = t;
            t = (_e15 + 1u);
        }
        loop_init_1 = false;
        uint _e3 = t;
        if ((_e3 < 12u)) {
        } else {
            break;
        }
        {
            uint _e6 = s_1;
            const uint _e7 = pcg(_e6);
            s_1 = _e7;
            uint _e9 = s_1;
            uint k_2 = (FIRST_LIFE + naga_mod(_e9, 1019u));
            const bool _e13 = claimSlot(k_2);
            if (_e13) {
                return k_2;
            }
        }
    }
    return NONE;
}

[numthreads(64, 1, 1)]
void injectSlots(uint3 gid : SV_DispatchThreadID)
{
    uint slot = NONE;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;
    uint s = (uint)0;
    uint k = FIRST_LIFE;
    bool local_4 = (bool)0;
    uint w = 0u;

    uint j = gid.x;
    const uint _e2 = handAt();
    uint _e9; ledger.InterlockedOr(((_e2 + H_IN) + 1u)*4, 0, _e9);
    if ((j >= _e9)) {
        return;
    }
    uint o_1 = ((_e2 + H_SP) + (j * 58u));
    uint want; ledger.InterlockedOr((o_1 + 56u)*4, 0, want);
    uint _e25; ledger.InterlockedOr((o_1 + 57u)*4, 0, _e25);
    bool stranger = (_e25 != 0u);
    uint serial; ledger.InterlockedOr((o_1 + 41u)*4, 0, serial);
    if (!(stranger)) {
        local = (want >= FIRST_LIFE);
    } else {
        local = false;
    }
    bool _e41 = local;
    if (_e41) {
        local_1 = (want < MAXK);
    } else {
        local_1 = false;
    }
    bool _e47 = local_1;
    if (_e47) {
        uint _e56 = asuint(genomeWords.Load(((want * G_WORDS) + 41u)*4));
        local_2 = (_e56 == serial);
    } else {
        local_2 = false;
    }
    bool _e59 = local_2;
    if (_e59) {
        _atomic_compare_exchange_result_Uint_4_ _e66; ledger.InterlockedCompareExchange((META_SLOT + want)*4, 0u, 1u, _e66.old_value);
        _e66.exchanged = (_e66.old_value == 0u);
        if (!(_e66.exchanged)) {
            local_3 = (_e66.old_value == 1u);
        } else {
            local_3 = true;
        }
        bool _e75 = local_3;
        if (_e75) {
            slot = want;
        }
    }
    uint _e76 = slot;
    if ((_e76 == NONE)) {
        uint _e81 = sim.seed;
        const uint _e86 = pcg(((serial ^ _e81) ^ (j * 7919u)));
        s = _e86;
        const uint _e88 = allocSlot(s);
        slot = _e88;
        uint2 loop_bound_2 = uint2(4294967295u, 4294967295u);
        bool loop_init_2 = true;
        while(true) {
            if (all(loop_bound_2 == uint2(0u, 0u))) { break; }
            loop_bound_2 -= uint2(loop_bound_2.y == 0u, 1u);
            if (!loop_init_2) {
                uint _e105 = k;
                k = (_e105 + 1u);
            }
            loop_init_2 = false;
            uint _e91 = slot;
            if ((_e91 == NONE)) {
                uint _e96 = k;
                local_4 = (_e96 < MAXK);
            } else {
                local_4 = false;
            }
            bool _e100 = local_4;
            if (_e100) {
            } else {
                break;
            }
            {
                uint _e101 = k;
                const bool _e102 = claimSlot(_e101);
                if (_e102) {
                    uint _e103 = k;
                    slot = _e103;
                }
            }
        }
        uint _e107 = slot;
        if ((_e107 != NONE)) {
            uint2 loop_bound_3 = uint2(4294967295u, 4294967295u);
            bool loop_init_3 = true;
            while(true) {
                if (all(loop_bound_3 == uint2(0u, 0u))) { break; }
                loop_bound_3 -= uint2(loop_bound_3.y == 0u, 1u);
                if (!loop_init_3) {
                    uint _e128 = w;
                    w = (_e128 + 1u);
                }
                loop_init_3 = false;
                uint _e112 = w;
                if ((_e112 < G_WORDS)) {
                } else {
                    break;
                }
                {
                    uint _e116 = slot;
                    uint _e119 = w;
                    uint _e123 = w;
                    uint _e126; ledger.InterlockedOr((o_1 + _e123)*4, 0, _e126);
                    genomeWords.Store(((_e116 * G_WORDS) + _e119)*4, asuint(_e126));
                }
            }
            if (stranger) {
                uint _e131 = slot;
                genomeWords.Store(((_e131 * G_WORDS) + 40u)*4, asuint(0u));
                uint _e139 = slot;
                uint _e148; ledger.InterlockedAdd(4, 1u, _e148);
                genomeWords.Store(((_e139 * G_WORDS) + 41u)*4, asuint((_e148 + 1u)));
                uint _e152 = slot;
                float _e160 = sim.time;
                genomeWords.Store(((_e152 * G_WORDS) + 42u)*4, asuint(asuint(_e160)));
                uint _e163 = slot;
                genomeWords.Store(((_e163 * G_WORDS) + 43u)*4, asuint(0u));
            }
        }
    }
    uint _e177 = slot;
    { uint dummy_1 = 0; ledger.InterlockedExchange((((_e2 + H_OUT) + 1u) + j)*4, _e177, dummy_1); }
    return;
}
