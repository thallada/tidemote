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

static const uint NONE = 4294967295u;
static const uint LIFE_WG = 128u;
static const uint BACK = 6u;
static const uint BW = 9u;

cbuffer sim : register(b0) { Sim sim; }
RWByteAddressBuffer sortedFull : register(u2);
RWByteAddressBuffer livingList : register(u12);
RWByteAddressBuffer bondsAt : register(u20);

[numthreads(128, 1, 1)]
void bondBackMain(uint3 gid : SV_DispatchThreadID)
{
    uint s = 0u;
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;
    bool local_3 = (bool)0;

    uint i = asuint(livingList.Load(gid.x*4));
    if ((i == NONE)) {
        return;
    }
    uint k = asuint(sortedFull.Load(16+i*40));
    uint _e15; bondsAt.InterlockedOr((i * BW)*4, 0, _e15);
    uint _e22; bondsAt.InterlockedOr(((i * BW) + 1u)*4, 0, _e22);
    uint2 b = uint2(_e15, _e22);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e89 = s;
            s = (_e89 + 1u);
        }
        loop_init = false;
        uint _e26 = s;
        if ((_e26 < 2u)) {
        } else {
            break;
        }
        {
            uint _e29 = s;
            uint j = b[min(uint(_e29), 1u)];
            uint _e33 = sim.count;
            if ((j < _e33)) {
                local = (j != i);
            } else {
                local = false;
            }
            bool _e39 = local;
            if (_e39) {
                uint _e45 = asuint(sortedFull.Load(16+j*40));
                local_1 = (_e45 == k);
            } else {
                local_1 = false;
            }
            bool _e48 = local_1;
            if (_e48) {
                uint _e55; bondsAt.InterlockedOr((j * BW)*4, 0, _e55);
                local_2 = (_e55 != i);
            } else {
                local_2 = false;
            }
            bool _e58 = local_2;
            if (_e58) {
                uint _e67; bondsAt.InterlockedOr(((j * BW) + 1u)*4, 0, _e67);
                local_3 = (_e67 != i);
            } else {
                local_3 = false;
            }
            bool _e70 = local_3;
            if (_e70) {
                uint _e78; bondsAt.InterlockedAdd(((j * BW) + 2u)*4, 1u, _e78);
                if ((_e78 < BACK)) {
                    { uint dummy = 0; bondsAt.InterlockedExchange((((j * BW) + 3u) + _e78)*4, i, dummy); }
                }
            }
        }
    }
    return;
}
