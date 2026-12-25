struct SeaU {
    float4 casc[2];
    float4 sys[2];
    float4 wave;
    float4 clock;
    float4 shape;
    uint4 seed;
    uint4 lay[3];
};

static const uint N = 256u;

cbuffer sea : register(b0) { SeaU sea; }
RWByteAddressBuffer h0_ : register(u1);

uint pcg(uint v)
{
    uint s = ((v * 747796405u) + 2891336453u);
    uint w = (((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u);
    return ((w >> 22u) ^ w);
}

float2 gauss(uint c, uint i, uint j)
{
    uint _e6 = sea.seed.x;
    const uint _e10 = pcg((_e6 ^ (c * 2654435769u)));
    const uint _e12 = pcg((_e10 ^ i));
    const uint _e16 = pcg((_e12 ^ (j * 2246822507u)));
    const uint _e19 = pcg((_e16 ^ 1759714724u));
    float u1_ = ((float((_e16 >> 8u)) + 0.5) / 16777216.0);
    float u2_ = (float((_e19 >> 8u)) / 16777216.0);
    return ((sqrt((-2.0 * log(u1_))) * float2(cos((6.2831855 * u2_)), sin((6.2831855 * u2_)))) * 0.70710677);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

[numthreads(16, 16, 1)]
void seaInit(uint3 g : SV_DispatchThreadID)
{
    uint c_1 = g.z;
    uint i_1 = g.x;
    uint j_1 = g.y;
    uint mi = naga_mod((N - i_1), N);
    uint mj = naga_mod((N - j_1), N);
    const float2 _e12 = gauss(c_1, mi, mj);
    const float2 _e21 = gauss(c_1, i_1, j_1);
    h0_.Store4(((((c_1 * N) + j_1) * N) + i_1)*16, asuint(float4(_e21, _e12.x, -(_e12.y))));
    return;
}
