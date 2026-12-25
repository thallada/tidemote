static const uint MAXK = 1024u;
static const uint FIRST_LIFE = 5u;
static const uint NONE = 4294967295u;
static const uint META_SLOT = 16u;
static const uint META_POP = 1040u;
static const uint LIFE_WG = 128u;

RWByteAddressBuffer ledger : register(u11);
RWByteAddressBuffer livingList : register(u12);
RWByteAddressBuffer frameCtr : register(u13);

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

[numthreads(256, 1, 1)]
void censusMain(uint3 gid : SV_DispatchThreadID)
{
    bool local = (bool)0;
    bool local_1 = (bool)0;
    bool local_2 = (bool)0;

    uint s = gid.x;
    uint n; frameCtr.InterlockedOr(0, 0, n);
    if ((s >= FIRST_LIFE)) {
        local = (s < MAXK);
    } else {
        local = false;
    }
    bool _e12 = local;
    if (_e12) {
        uint _e17; ledger.InterlockedOr((META_SLOT + s)*4, 0, _e17);
        if ((_e17 == 1u)) {
            uint _e26; ledger.InterlockedOr((META_POP + s)*4, 0, _e26);
            local_1 = (_e26 == 0u);
        } else {
            local_1 = false;
        }
        bool _e30 = local_1;
        if (_e30) {
            { uint dummy = 0; ledger.InterlockedExchange((META_SLOT + s)*4, 0u, dummy); }
            uint _e39; ledger.InterlockedAdd(32, 1u, _e39);
        }
    }
    uint padded = (naga_div(((n + LIFE_WG) - 1u), LIFE_WG) * LIFE_WG);
    if ((s < LIFE_WG)) {
        local_2 = ((n + s) < padded);
    } else {
        local_2 = false;
    }
    bool _e55 = local_2;
    if (_e55) {
        livingList.Store((n + s)*4, asuint(NONE));
    }
    if ((s == 0u)) {
        { uint dummy_1 = 0; frameCtr.InterlockedExchange(4, naga_div(((n + LIFE_WG) - 1u), LIFE_WG), dummy_1); }
        { uint dummy_2 = 0; frameCtr.InterlockedExchange(8, 1u, dummy_2); }
        { uint dummy_3 = 0; frameCtr.InterlockedExchange(12, 1u, dummy_3); }
        { uint dummy_4 = 0; frameCtr.InterlockedExchange(16, 4u, dummy_4); }
        { uint dummy_5 = 0; frameCtr.InterlockedExchange(20, n, dummy_5); }
        { uint dummy_6 = 0; frameCtr.InterlockedExchange(24, 0u, dummy_6); }
        { uint dummy_7 = 0; frameCtr.InterlockedExchange(28, 0u, dummy_7); }
        { uint dummy_8 = 0; frameCtr.InterlockedExchange(32, 4u, dummy_8); }
        { uint dummy_9 = 0; frameCtr.InterlockedExchange(40, 0u, dummy_9); }
        { uint dummy_10 = 0; frameCtr.InterlockedExchange(44, 0u, dummy_10); }
        return;
    } else {
        return;
    }
}
