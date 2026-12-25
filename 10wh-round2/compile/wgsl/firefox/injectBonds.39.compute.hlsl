static const uint NONE = 4294967295u;
static const uint MAX_CELLS = 524288u;
static const uint HAND_WORDS = 38732u;
static const uint PIPE_SP = 64u;
static const uint H_IN = 4097u;
static const uint H_IDS = 26249u;
static const uint PIPE_IDS = 64u;
static const uint PIPE_EARLIER = 16384u;
static const uint H_LINKS = 26377u;
static const uint H_OUT = 30473u;
static const uint NOTE_WORDS = 16388u;
static const uint HEAT_ACC_WORDS = 1048644u;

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

uint injectEnd(uint b, uint r, uint n)
{
    if ((r < PIPE_EARLIER)) {
        uint _e15; ledger.InterlockedOr(((((b + H_OUT) + 1u) + PIPE_SP) + r)*4, 0, _e15);
        return ((r < n) ? _e15 : NONE);
    }
    uint q = (r - PIPE_EARLIER);
    uint _e28; ledger.InterlockedOr((((b + H_IDS) + PIPE_IDS) + q)*4, 0, _e28);
    uint _e35; ledger.InterlockedOr(((b + H_IN) + 5u)*4, 0, _e35);
    return ((q < _e35) ? _e28 : NONE);
}

[numthreads(64, 1, 1)]
void injectBonds(uint3 gid : SV_DispatchThreadID)
{
    bool local = (bool)0;
    bool local_1 = (bool)0;

    uint k = gid.x;
    const uint _e2 = handAt();
    uint _e9; ledger.InterlockedOr(((_e2 + H_IN) + 6u)*4, 0, _e9);
    if ((k >= _e9)) {
        return;
    }
    uint _e15; ledger.InterlockedOr((_e2 + H_IN)*4, 0, _e15);
    uint _e20; ledger.InterlockedOr((_e2 + H_OUT)*4, 0, _e20);
    uint n_1 = min(_e15, _e20);
    uint l; ledger.InterlockedOr(((_e2 + H_LINKS) + k)*4, 0, l);
    const uint _e30 = injectEnd(_e2, (l & 32767u), n_1);
    const uint _e35 = injectEnd(_e2, ((l >> 15u) & 32767u), n_1);
    if (!((_e30 == NONE))) {
        local = (_e35 == NONE);
    } else {
        local = true;
    }
    bool _e44 = local;
    if (!(_e44)) {
        local_1 = (_e30 == _e35);
    } else {
        local_1 = true;
    }
    bool _e50 = local_1;
    if (_e50) {
        return;
    }
    intent.Store((2u + ((l >> 30u) & 1u))*4+_e30*16, asuint(_e35));
    return;
}
