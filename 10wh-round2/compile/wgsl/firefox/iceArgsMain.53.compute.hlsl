struct IceShow {
    float k;
    uint cells;
    uint w;
    uint h;
};

RWByteAddressBuffer heat : register(u0);
cbuffer u : register(b1) { IceShow u; }
RWByteAddressBuffer args : register(u3);

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

[numthreads(1, 1, 1)]
void iceArgsMain()
{
    uint _e2; heat.InterlockedOr(8388608, 0, _e2);
    uint _e5; heat.InterlockedOr(10485776, 0, _e5);
    uint any_ = (_e2 | _e5);
    { uint dummy = 0; heat.InterlockedExchange(10485776, 0u, dummy); }
    uint _e15 = u.cells;
    args.Store(0, asuint(((any_ != 0u) ? naga_div((_e15 + 63u), 64u) : 0u)));
    args.Store(4, asuint(1u));
    args.Store(8, asuint(1u));
    return;
}
