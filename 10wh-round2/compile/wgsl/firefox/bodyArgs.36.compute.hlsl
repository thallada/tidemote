static const uint LIFE_WG = 128u;

RWByteAddressBuffer subL : register(u26);
RWByteAddressBuffer subArgs : register(u27);

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

typedef uint ret_Constructarray3_uint_[3];
ret_Constructarray3_uint_ Constructarray3_uint_(uint arg0, uint arg1, uint arg2) {
    uint ret[3] = { arg0, arg1, arg2 };
    return ret;
}

[numthreads(1, 1, 1)]
void bodyArgs()
{
    uint _e3; subL.InterlockedOr(0, 0, _e3);
    {
        uint _value2[3] = Constructarray3_uint_(naga_div(((_e3 + LIFE_WG) - 1u), LIFE_WG), 1u, 1u);
        subArgs.Store(0, asuint(_value2[0]));
        subArgs.Store(4, asuint(_value2[1]));
        subArgs.Store(8, asuint(_value2[2]));
    }
    return;
}
