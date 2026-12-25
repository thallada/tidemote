RWByteAddressBuffer cellStart : register(u6);
RWByteAddressBuffer blockSums : register(u7);

[numthreads(256, 1, 1)]
void scanAdd(uint3 gid : SV_DispatchThreadID, uint3 wg : SV_GroupID)
{
    uint _e8 = asuint(cellStart.Load(gid.x*4));
    uint _e12 = asuint(blockSums.Load(wg.x*4));
    cellStart.Store(gid.x*4, asuint((_e8 + _e12)));
    return;
}
