import { expect } from "chai";
import { ethers } from "hardhat";

describe("VeriMLToken", function () {
  it("mints the fixed supply according to the whitepaper allocation", async () => {
    const [deployer, community, treasury, team, evaluatorRewards, research, partners, liquidity] =
      await ethers.getSigners();

    const token = await (await ethers.getContractFactory("VeriMLToken")).deploy(
      community.address,
      treasury.address,
      team.address,
      evaluatorRewards.address,
      research.address,
      partners.address,
      liquidity.address
    );

    const totalSupply = await token.totalSupply();
    expect(totalSupply).to.equal(ethers.parseEther("1000000000"));

    expect(await token.balanceOf(community.address)).to.equal(ethers.parseEther("300000000"));
    expect(await token.balanceOf(treasury.address)).to.equal(ethers.parseEther("180000000"));
    expect(await token.balanceOf(team.address)).to.equal(ethers.parseEther("160000000"));
    expect(await token.balanceOf(evaluatorRewards.address)).to.equal(ethers.parseEther("120000000"));
    expect(await token.balanceOf(research.address)).to.equal(ethers.parseEther("100000000"));
    expect(await token.balanceOf(partners.address)).to.equal(ethers.parseEther("90000000"));
    expect(await token.balanceOf(liquidity.address)).to.equal(ethers.parseEther("50000000"));
  });

  it("rejects zero-address allocation buckets", async () => {
    const [, community, treasury, team, evaluatorRewards, research, partners] = await ethers.getSigners();

    await expect(
      (await ethers.getContractFactory("VeriMLToken")).deploy(
        community.address,
        treasury.address,
        team.address,
        evaluatorRewards.address,
        research.address,
        partners.address,
        ethers.ZeroAddress
      )
    ).to.be.revertedWith("ZERO_LIQUIDITY");
  });
});