// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * VeriMLToken
 * @notice Fixed-supply ERC20 token aligned with the Assignment 2 tokenomics model.
 * @dev The token is not yet required by the core MVP workflow, but it implements
 * the proposed VML ecosystem token described in the whitepaper so that the
 * Assignment 3 prototype reflects both the certification workflow and the token model.
 */
contract VeriMLToken is ERC20 {
    uint256 public constant MAX_SUPPLY = 1_000_000_000 ether;

    uint256 public constant COMMUNITY_ALLOCATION = 30;
    uint256 public constant TREASURY_ALLOCATION = 18;
    uint256 public constant TEAM_ALLOCATION = 16;
    uint256 public constant EVALUATOR_ALLOCATION = 12;
    uint256 public constant RESEARCH_ALLOCATION = 10;
    uint256 public constant PARTNER_ALLOCATION = 9;
    uint256 public constant LIQUIDITY_ALLOCATION = 5;

    constructor(
        address community,
        address treasury,
        address team,
        address evaluatorRewards,
        address researchGrants,
        address strategicPartners,
        address liquidity
    ) ERC20("VeriML Token", "VML") {
        require(community != address(0), "ZERO_COMMUNITY");
        require(treasury != address(0), "ZERO_TREASURY");
        require(team != address(0), "ZERO_TEAM");
        require(evaluatorRewards != address(0), "ZERO_EVALUATOR");
        require(researchGrants != address(0), "ZERO_RESEARCH");
        require(strategicPartners != address(0), "ZERO_PARTNERS");
        require(liquidity != address(0), "ZERO_LIQUIDITY");

        _mint(community, (MAX_SUPPLY * COMMUNITY_ALLOCATION) / 100);
        _mint(treasury, (MAX_SUPPLY * TREASURY_ALLOCATION) / 100);
        _mint(team, (MAX_SUPPLY * TEAM_ALLOCATION) / 100);
        _mint(evaluatorRewards, (MAX_SUPPLY * EVALUATOR_ALLOCATION) / 100);
        _mint(researchGrants, (MAX_SUPPLY * RESEARCH_ALLOCATION) / 100);
        _mint(strategicPartners, (MAX_SUPPLY * PARTNER_ALLOCATION) / 100);
        _mint(liquidity, (MAX_SUPPLY * LIQUIDITY_ALLOCATION) / 100);
    }
}