ByteAddressBuffer quadR : register(t16);
RWByteAddressBuffer prepArgsW : register(u40);

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

[numthreads(1, 1, 1)]
void pointPrepArgs()
{
    uint nFull = asuint(quadR.Load(208));
    uint nBare = asuint(quadR.Load(212));
    prepArgsW.Store(0, asuint(naga_div((nFull + 63u), 64u)));
    prepArgsW.Store(4, asuint(1u));
    prepArgsW.Store(8, asuint(1u));
    prepArgsW.Store(12, asuint(0u));
    prepArgsW.Store(16, asuint(naga_div((nBare + 63u), 64u)));
    prepArgsW.Store(20, asuint(1u));
    prepArgsW.Store(24, asuint(1u));
    prepArgsW.Store(28, asuint(0u));
    return;
}
