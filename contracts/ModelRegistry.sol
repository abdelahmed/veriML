// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {EvaluatorVerifier} from "./EvaluatorVerifier.sol";
import {CertificationNFT} from "./CertificationNFT.sol";

/**
 * ModelRegistry
 * - Stores model submissions
 * - Accepts signed evaluation attestations (EIP-712) verified by EvaluatorVerifier
 * - Mints a certification NFT if tier >= BRONZE
 *
 * Design notes:
 * - This prototype is "profile-based": each evaluation is valid under (profileId, profileSpecHash).
 * - evalHash is the keccak256 hash of the off-chain EvaluationReport JSON (stable-serialized).
 */
contract ModelRegistry {
    enum Status { SUBMITTED, EVALUATED, CERTIFIED }
    enum Tier { NONE, BRONZE, SILVER, GOLD }

    struct Scores {
        uint16 acc_bps;
        uint16 rob_bps;
        uint16 cal_bps;
        uint16 fair_bps;
        uint16 overall_bps;
    }

    struct ModelEntry {
        address submitter;
        string metadataURI;
        string modelURI;

        // Profile-scoped evaluation
        bytes32 profileId;
        bytes32 profileSpecHash;
        bytes32 evalHash;

        Scores scores;
        Tier tier;

        Status status;
        uint256 nonce;
        uint64 evaluatedAt;
        uint256 certTokenId; // 0 if none
    }

    EvaluatorVerifier public verifier;
    CertificationNFT public certNFT;

    uint256 public nextModelId = 1;
    mapping(uint256 => ModelEntry) public models;

    event ModelSubmitted(uint256 indexed modelId, address indexed submitter);
    event EvaluationPosted(uint256 indexed modelId, bytes32 evalHash, Tier tier, address indexed evaluator);
    event Certified(uint256 indexed modelId, uint256 indexed tokenId);

    constructor(address verifierAddr, address certNftAddr) {
        verifier = EvaluatorVerifier(verifierAddr);
        certNFT = CertificationNFT(certNftAddr);
    }

    function submitModel(string calldata metadataURI, string calldata modelURI) external returns (uint256 modelId) {
        modelId = nextModelId++;
        ModelEntry storage m = models[modelId];
        m.submitter = msg.sender;
        m.metadataURI = metadataURI;
        m.modelURI = modelURI;
        m.status = Status.SUBMITTED;
        m.nonce = 0;
        emit ModelSubmitted(modelId, msg.sender);
    }

    function postEvaluation(
        uint256 modelId,
        bytes32 profileId,
        bytes32 profileSpecHash,
        bytes32 evalHash,
        Scores calldata scores,
        Tier tier,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external {
        ModelEntry storage m = models[modelId];
        require(m.submitter != address(0), "MODEL_NOT_FOUND");
        require(deadline >= block.timestamp, "ATTESTATION_EXPIRED");
        require(nonce == m.nonce, "BAD_NONCE");

        // Recover signer and ensure allowlisted
        address signer = verifier.verifyAuthorizedSigner(
            address(this),
            modelId,
            profileId,
            profileSpecHash,
            evalHash,
            scores.acc_bps,
            scores.rob_bps,
            scores.cal_bps,
            scores.fair_bps,
            scores.overall_bps,
            uint8(tier),
            nonce,
            deadline,
            signature
        );

        // Store
        m.profileId = profileId;
        m.profileSpecHash = profileSpecHash;
        m.evalHash = evalHash;
        m.scores = scores;
        m.tier = tier;

        m.status = Status.EVALUATED;
        m.evaluatedAt = uint64(block.timestamp);
        m.nonce = m.nonce + 1;

        emit EvaluationPosted(modelId, evalHash, tier, signer);
    }

    function mintCertification(uint256 modelId) external returns (uint256 tokenId) {
        ModelEntry storage m = models[modelId];
        require(m.submitter != address(0), "MODEL_NOT_FOUND");
        require(m.status == Status.EVALUATED, "NOT_EVALUATED");
        require(m.tier != Tier.NONE, "NOT_CERTIFIABLE");
        require(m.certTokenId == 0, "ALREADY_CERTIFIED");

        // Mint to submitter (portable certificate)
        tokenId = certNFT.mint(m.submitter);
        m.certTokenId = tokenId;
        m.status = Status.CERTIFIED;

        emit Certified(modelId, tokenId);
    }

    function getModelSummary(uint256 modelId)
        external
        view
        returns (
            address submitter,
            string memory metadataURI,
            string memory modelURI,
            bytes32 profileId,
            bytes32 profileSpecHash,
            bytes32 evalHash,
            uint16 acc_bps,
            uint16 rob_bps,
            uint16 cal_bps,
            uint16 fair_bps,
            uint16 overall_bps,
            Tier tier,
            Status status,
            uint256 nonce,
            uint64 evaluatedAt,
            uint256 certTokenId
        )
    {
        ModelEntry storage m = models[modelId];
        require(m.submitter != address(0), "MODEL_NOT_FOUND");

        submitter = m.submitter;
        metadataURI = m.metadataURI;
        modelURI = m.modelURI;
        profileId = m.profileId;
        profileSpecHash = m.profileSpecHash;
        evalHash = m.evalHash;
        acc_bps = m.scores.acc_bps;
        rob_bps = m.scores.rob_bps;
        cal_bps = m.scores.cal_bps;
        fair_bps = m.scores.fair_bps;
        overall_bps = m.scores.overall_bps;
        tier = m.tier;
        status = m.status;
        nonce = m.nonce;
        evaluatedAt = m.evaluatedAt;
        certTokenId = m.certTokenId;
    }
}
