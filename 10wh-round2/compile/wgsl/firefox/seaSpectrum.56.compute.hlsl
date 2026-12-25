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
RWByteAddressBuffer work : register(u2);

uint bandAt(uint t, uint f)
{
    return ((t > f) ? ((t + N) - ((2u * f) + 1u)) : t);
}

float2 waveK(uint c_1, uint i, uint j)
{
    float2 f_1 = (float2(float(i), float(j)) - ((uint2(i, j) >= (128u).xx) ? (256.0).xx : (0.0).xx));
    float4 _e21 = sea.casc[c_1];
    return ((6.2831855 * f_1) / _e21.xy);
}

float amp(uint c_2, uint i_1, uint j_1)
{
    bool local = (bool)0;
    bool local_1 = (bool)0;
    float phi = 0.0;
    uint s = 0u;

    const float2 _e3 = waveK(c_2, i_1, j_1);
    float k = length(_e3);
    float4 band = sea.casc[c_2];
    if (!((k < band.z))) {
        local = (k >= band.w);
    } else {
        local = true;
    }
    bool _e17 = local;
    if (!(_e17)) {
        local_1 = (k <= 0.0);
    } else {
        local_1 = true;
    }
    bool _e24 = local_1;
    if (_e24) {
        return 0.0;
    }
    float _e32 = sea.wave.x;
    float off = abs(cos(((atan2(_e3.y, _e3.x) - _e32) * 0.5)));
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e105 = s;
            s = (_e105 + 1u);
        }
        loop_init = false;
        uint _e42 = s;
        if ((_e42 < 2u)) {
        } else {
            break;
        }
        {
            uint _e47 = s;
            float kp = sea.sys[_e47].x;
            float sig = ((k < kp) ? 0.07 : 0.09);
            float e = (sqrt((k / kp)) - 1.0);
            float r = exp(((-(e) * e) / ((2.0 * sig) * sig)));
            float _e66 = phi;
            uint _e69 = s;
            float _e72 = sea.sys[_e69].y;
            float _e76 = sea.wave.y;
            float _e90 = sea.wave.z;
            uint _e95 = s;
            float _e98 = sea.sys[_e95].z;
            phi = (_e66 + ((((_e72 * pow(k, -(_e76))) * exp(((-1.25 * (kp / k)) * (kp / k)))) * pow(_e90, r)) * pow(off, (2.0 * _e98))));
        }
    }
    float dk = (39.478416 / (band.x * band.y));
    float _e112 = phi;
    float _e116 = sea.wave.w;
    float _e122 = sea.wave.w;
    return sqrt((((_e112 * exp((-((k / _e116)) * (k / _e122)))) * dk) * 0.5));
}

float2 cmul(float2 a, float2 b)
{
    return float2(((a.x * b.x) - (a.y * b.y)), ((a.x * b.y) + (a.y * b.x)));
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

float2 waveH(uint c_3, uint i_2, uint j_2)
{
    uint at = ((((c_3 * N) + j_2) * N) + i_2);
    const float2 _e9 = waveK(c_3, i_2, j_2);
    float k_1 = length(_e9);
    if ((k_1 <= 0.0)) {
        return (0.0).xx;
    }
    float w0_ = sea.clock.y;
    float _e22 = sea.clock.z;
    float _e26 = sea.clock.w;
    float _e31 = sea.shape.x;
    float w = (round(((_e22 * pow((k_1 / _e26), _e31)) / w0_)) * w0_);
    float _e40 = sea.clock.x;
    float ph = (w * _e40);
    float2 e_1 = float2(cos(ph), sin(ph));
    float4 s_1 = asfloat(h0_.Load4(at*16));
    const float _e49 = amp(c_3, i_2, j_2);
    const float2 _e51 = cmul((s_1.xy * _e49), e_1);
    const float _e61 = amp(c_3, naga_mod((N - i_2), N), naga_mod((N - j_2), N));
    const float2 _e67 = cmul((s_1.zw * _e61), float2(e_1.x, -(e_1.y)));
    return (_e51 + _e67);
}

typedef float ret_ZeroValuearray4_float_[4];
ret_ZeroValuearray4_float_ ZeroValuearray4_float_() {
    return (float[4])0;
}

[numthreads(16, 16, 1)]
void seaSpectrum(uint3 g : SV_DispatchThreadID)
{
    float o[4] = ZeroValuearray4_float_();
    uint c = 0u;

    uint4 lay = sea.lay[g.z];
    if ((g.y > (2u * lay.z))) {
        return;
    }
    uint x = g.x;
    const uint _e14 = bandAt(g.y, lay.z);
    uint at_1 = ((((lay.x * N) + _e14) * N) + x);
    uint fx = ((x >= 128u) ? (N - x) : x);
    if ((fx > lay.y)) {
        work.Store4(at_1*16, asuint((0.0).xxxx));
        return;
    }
    if ((lay.x == 2u)) {
        uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
        bool loop_init_1 = true;
        while(true) {
            if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
            loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
            if (!loop_init_1) {
                uint _e72 = c;
                c = (_e72 + 1u);
            }
            loop_init_1 = false;
            uint _e40 = c;
            if ((_e40 < 2u)) {
            } else {
                break;
            }
            {
                uint _e43 = c;
                const float2 _e44 = waveH(_e43, x, _e14);
                uint _e49 = c;
                float2 v = (((_e49 & 1u) == 1u) ? float2(-(_e44.y), _e44.x) : _e44);
                uint _e55 = c;
                float _e59 = o[min(uint((_e55 & 2u)), 3u)];
                o[min(uint((_e55 & 2u)), 3u)] = (_e59 + v.x);
                uint _e62 = c;
                float _e68 = o[min(uint(((_e62 & 2u) + 1u)), 3u)];
                o[min(uint(((_e62 & 2u) + 1u)), 3u)] = (_e68 + v.y);
            }
        }
        float _e77 = o[0];
        float _e79 = o[1];
        float _e81 = o[2];
        float _e83 = o[3];
        work.Store4(at_1*16, asuint(float4(_e77, _e79, _e81, _e83)));
        return;
    }
    uint c_4 = lay.x;
    const float2 _e86 = waveK(c_4, x, _e14);
    float k_2 = length(_e86);
    if ((k_2 <= 0.0)) {
        work.Store4(at_1*16, asuint((0.0).xxxx));
        return;
    }
    const float2 _e94 = waveH(c_4, x, _e14);
    float2 ih = float2(-(_e94.y), _e94.x);
    float2 A = ((ih * _e86.x) + (float2(-(ih.y), ih.x) * _e86.y));
    float2 B = ((-(ih) * (_e86.x / k_2)) + (_e94 * (_e86.y / k_2)));
    work.Store4(at_1*16, asuint(float4(A, B)));
    return;
}
