struct View {
    float2 cam;
    float2 world;
    float2 res;
    float ppu;
    float pointSize;
    float pointGain;
    float lineGain;
    float linkR;
    float time;
    uint selId;
    float matterGain;
    uint focusOn;
    uint roleMask;
    uint stateMode;
    float mute;
    uint memberKind;
    uint memberN;
    uint detail;
    uint culled;
    float splat;
    float tightFrom;
    float level;
    uint flags;
    float interiorFrom;
    float tightSpan;
    float4 tide[4];
    float4 tidePh;
    float4 sun;
    float4 lamp;
    float4 crumble[4];
    float bond;
    uint jellyStamp;
    uint jellyCols;
    uint wraps;
    float4 needle;
    float simT;
    float shownLag;
    float anim;
    float simRec;
};

static const uint JELLY_TILE = 8u;

cbuffer view : register(b0) { View view; }
ByteAddressBuffer jellyTilesR : register(t32);

uint naga_div(uint lhs, uint rhs) {
    return lhs / (rhs == 0u ? 1u : rhs);
}

uint naga_mod(uint lhs, uint rhs) {
    return lhs % (rhs == 0u ? 1u : rhs);
}

uint2 naga_f2u32(float2 value) {
    return uint2(clamp(value, 0.0, 4294967000.0));
}

float4 vsJellyTile(uint vi : SV_VertexID, uint ii : SV_InstanceID) : SV_Position
{
    bool hit = false;
    uint y = (uint)0;
    uint x = (uint)0;
    bool local = (bool)0;

    uint cols = view.jellyCols;
    float2 _e7 = view.res;
    float _e10 = view.ppu;
    uint2 dims = naga_f2u32(ceil((_e7 / (((_e10 >= 400.0) ? 8.0 : 4.0)).xx)));
    uint rows = naga_div(((dims.y + JELLY_TILE) - 1u), JELLY_TILE);
    uint2 t = uint2(naga_mod(ii, cols), naga_div(ii, cols));
    y = (max(t.y, 1u) - 1u);
    uint2 loop_bound = uint2(4294967295u, 4294967295u);
    bool loop_init = true;
    while(true) {
        if (all(loop_bound == uint2(0u, 0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e81 = y;
            y = (_e81 + 1u);
        }
        loop_init = false;
        uint _e38 = y;
        if ((_e38 <= min((t.y + 1u), (rows - 1u)))) {
        } else {
            break;
        }
        {
            x = (max(t.x, 1u) - 1u);
            uint2 loop_bound_1 = uint2(4294967295u, 4294967295u);
            bool loop_init_1 = true;
            while(true) {
                if (all(loop_bound_1 == uint2(0u, 0u))) { break; }
                loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
                if (!loop_init_1) {
                    uint _e78 = x;
                    x = (_e78 + 1u);
                }
                loop_init_1 = false;
                uint _e52 = x;
                if ((_e52 <= min((t.x + 1u), (cols - 1u)))) {
                } else {
                    break;
                }
                {
                    bool _e60 = hit;
                    if (!(_e60)) {
                        uint _e65 = y;
                        uint _e67 = x;
                        uint _e70 = asuint(jellyTilesR.Load(((_e65 * cols) + _e67)*4));
                        uint _e73 = view.jellyStamp;
                        local = (_e70 == _e73);
                    } else {
                        local = true;
                    }
                    bool _e76 = local;
                    hit = _e76;
                }
            }
        }
    }
    bool _e83 = hit;
    if (!(_e83)) {
        return float4(2.0, 2.0, 0.0, 1.0);
    }
    float2 uv = (float2(((t + uint2((vi & 1u), (vi >> 1u))) * JELLY_TILE)) / float2(dims));
    return float4(((uv.x * 2.0) - 1.0), (1.0 - (uv.y * 2.0)), 0.0, 1.0);
}
