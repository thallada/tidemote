struct Post {
    float2 res;
    float bloom;
    float specks;
    float time;
    float season;
    float tideVis;
    float ppu;
    float2 cam;
    float2 world;
    float simTime;
    float ambient;
    float optics;
    float heatVis;
    float4 tide[4];
    float4 tidePh;
    float4 waves[4];
    float4 heat;
    float4 pond;
    float4 weather;
    float4 duck;
    float4 duckB;
    float4 drops[4];
    float4 parch;
    float4 seaHead;
    float4 seaC[2];
    float4 seaLook;
    float4 seaDepth;
    float4 lamp;
    float4 lens;
    float4 tool;
    float4 toolB;
    float4 look[4];
    float4 murk;
    float4 murkB;
    float4 edgePh;
    float4 focus;
    float4 display;
};

static const float3 MUD_DEPTH = float3(0.93, 0.85, 0.76);
static const float3 MUD_CELL = float3(2.0, 4.0, 7.5);
static const float3 MUD_BLUR = float3(0.14, 0.1, 0.7);
static const float3 MUD_EDGE = float3(1.5, 0.9, 2.4);
static const float3 MUD_LEVEL = float3(0.6, 0.58, 0.61);

cbuffer post : register(b2) { Post post; }
RWTexture2D<float4> opticsW : register(u25);

float sqr(float x)
{
    return (x * x);
}

float atan2z(float y, float x_1)
{
    bool local = (bool)0;

    if ((x_1 == 0.0)) {
        local = (y == 0.0);
    } else {
        local = false;
    }
    bool _e10 = local;
    return (_e10 ? 0.0 : atan2(y, x_1));
}

float4 microHash(float2 p)
{
    float4 h = (float4)0;

    h = frac((float4(p.xy, (p.xy + float2(19.19, 73.73))) * float4(0.1031, 0.103, 0.0973, 0.1099)));
    float4 _e16 = h;
    float4 _e17 = h;
    float4 _e18 = h;
    h = (_e16 + (dot(_e17, (_e18.wzxy + (33.33).xxxx))).xxxx);
    float4 _e26 = h;
    float4 _e28 = h;
    float4 _e31 = h;
    return frac(((_e26.xxyz + _e28.yzzw) * _e31.zywx));
}

float opticDust(float2 q)
{
    float dust_1 = 0.0;
    int y_1 = int(-1);
    int x_2 = (int)0;

    float edge = smoothstep(1.1, 1.9, length(q));
    if ((edge <= 0.0)) {
        return 0.0;
    }
    float2 g_1 = (q * 2.2);
    float2 base = floor(g_1);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            int _e69 = y_1;
            y_1 = asint(asuint(_e69) + asuint(int(1)));
        }
        loop_init = false;
        int _e15 = y_1;
        if ((_e15 <= int(1))) {
        } else {
            break;
        }
        {
            x_2 = int(-1);
            uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
            bool loop_init_1 = true;
            while(true) {
                if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                if (!loop_init_1) {
                    int _e66 = x_2;
                    x_2 = asint(asuint(_e66) + asuint(int(1)));
                }
                loop_init_1 = false;
                int _e20 = x_2;
                if ((_e20 <= int(1))) {
                } else {
                    break;
                }
                {
                    int _e23 = x_2;
                    int _e25 = y_1;
                    float2 cell = (base + float2(float(_e23), float(_e25)));
                    const float4 _e32 = microHash((cell + (41.0).xx));
                    if ((_e32.w < 0.55)) {
                        continue;
                    }
                    float d = (length(((g_1 - cell) - _e32.xy)) / lerp(0.15, 0.5, _e32.z));
                    float _e45 = dust_1;
                    dust_1 = (_e45 + (((1.0 - smoothstep(0.75, 1.0, d)) * (0.4 + (0.6 * smoothstep(0.4, 0.92, d)))) * lerp(0.4, 1.0, _e32.y)));
                }
            }
        }
    }
    float _e71 = dust_1;
    return (_e71 * edge);
}

uint2 NagaRWDimensions2D(RWTexture2D<float4> tex)
{
    uint4 ret;
    tex.GetDimensions(ret.x, ret.y);
    return ret.xy;
}

[numthreads(8, 8, 1)]
void opticsMain(uint3 g : SV_DispatchThreadID)
{
    float fq = (float)0;
    float rim = 0.0;
    float dust = 0.0;

    if (any((g.xy >= NagaRWDimensions2D(opticsW)))) {
        return;
    }
    float k = post.optics;
    float2 _e16 = post.res;
    float _e23 = post.res.y;
    float2 q_1 = (((float2(g.xy) + (0.5).xx) - (_e16 * 0.5)) / ((_e23 * 0.5)).xx);
    float _e31 = post.res.x;
    float _e35 = post.res.y;
    float corner = length(float2((_e31 / _e35), 1.0));
    fq = length(q_1);
    float iris = post.look[3].y;
    if ((iris > 0.0)) {
        const float _e54 = atan2z(q_1.y, q_1.x);
        float th = (_e54 + 0.31);
        float _e57 = fq;
        float _e58 = fq;
        fq = lerp(_e57, ((_e58 / (cos((0.6981317 * 0.5)) / cos((th - (0.6981317 * (floor((th / 0.6981317)) + 0.5)))))) / lerp(1.0, 0.86, iris)), iris);
        float _e77 = fq;
        const float _e83 = sqr(((_e77 - (corner * 0.84)) * 30.0));
        rim = ((iris * k) * exp(-(_e83)));
    }
    float _e91 = fq;
    float stop = lerp(1.0, (1.0 - (0.85 * smoothstep((corner * 0.78), (corner * 1.02), _e91))), k);
    if ((k > 0.0)) {
        const float _e103 = opticDust(q_1);
        dust = (_e103 * k);
    }
    float _e107 = rim;
    float _e108 = dust;
    opticsW[g.xy] = float4(_e107, stop, _e108, 0.0);
    return;
}
