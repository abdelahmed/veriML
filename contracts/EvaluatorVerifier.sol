// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * EvaluatorVerifier
 * - Allowlist of authorized evaluators
 * - EIP-712 hashing for EvalAttestation
 * - Signature recovery and authorization check
 *
 * NOTE: We intentionally keep this contract simple for course scope.
 */
contract EvaluatorVerifier {
    bytes32 private constant _SECP256K1N_HALF =
        0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0;

    // -----------------------------
    // Admin / allowlist
    // -----------------------------
    address public owner;
    mapping(address => bool) private authorized;

    event EvaluatorAuthorized(address indexed evaluator, bool isAuthorized);

    modifier onlyOwner() {
        require(msg.sender == owner, "NOT_OWNER");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function setAuthorizedEvaluator(address evaluator, bool isAuth) external onlyOwner {
        authorized[evaluator] = isAuth;
        emit EvaluatorAuthorized(evaluator, isAuth);
    }

    function isAuthorizedEvaluator(address who) external view returns (bool) {
        return authorized[who];
    }

    // -----------------------------
    // EIP-712
    // -----------------------------
    // Domain: name="VeriML", version="1"
    bytes32 private constant _EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant _NAME_HASH = keccak256(bytes("VeriML"));
    bytes32 private constant _VERSION_HASH = keccak256(bytes("1"));

    // Must match Python typed-data EXACTLY (names + types + order)
    bytes32 public constant EVAL_ATTESTATION_TYPEHASH = keccak256(
        "EvalAttestation("
            "uint256 modelId,"
            "bytes32 profileId,"
            "bytes32 profileSpecHash,"
            "bytes32 evalHash,"
            "uint16 acc_bps,"
            "uint16 rob_bps,"
            "uint16 cal_bps,"
            "uint16 fair_bps,"
            "uint16 overall_bps,"
            "uint8 tier,"
            "uint256 nonce,"
            "uint256 deadline"
        ")"
    );

    function domainSeparatorV4(address verifyingContract) public view returns (bytes32) {
        return keccak256(
            abi.encode(
                _EIP712_DOMAIN_TYPEHASH,
                _NAME_HASH,
                _VERSION_HASH,
                block.chainid,
                verifyingContract
            )
        );
    }

    function hashAttestation(
        address verifyingContract,
        uint256 modelId,
        bytes32 profileId,
        bytes32 profileSpecHash,
        bytes32 evalHash,
        uint16 acc_bps,
        uint16 rob_bps,
        uint16 cal_bps,
        uint16 fair_bps,
        uint16 overall_bps,
        uint8 tier,
        uint256 nonce,
        uint256 deadline
    ) public view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(
                EVAL_ATTESTATION_TYPEHASH,
                modelId,
                profileId,
                profileSpecHash,
                evalHash,
                acc_bps,
                rob_bps,
                cal_bps,
                fair_bps,
                overall_bps,
                tier,
                nonce,
                deadline
            )
        );

        // EIP-712 digest: keccak256("\x19\x01" || domainSeparator || structHash)
        return keccak256(abi.encodePacked("\x19\x01", domainSeparatorV4(verifyingContract), structHash));
    }

    function recoverSigner(
        address verifyingContract,
        uint256 modelId,
        bytes32 profileId,
        bytes32 profileSpecHash,
        bytes32 evalHash,
        uint16 acc_bps,
        uint16 rob_bps,
        uint16 cal_bps,
        uint16 fair_bps,
        uint16 overall_bps,
        uint8 tier,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external view returns (address signer) {
        bytes32 digest = hashAttestation(
            verifyingContract,
            modelId,
            profileId,
            profileSpecHash,
            evalHash,
            acc_bps,
            rob_bps,
            cal_bps,
            fair_bps,
            overall_bps,
            tier,
            nonce,
            deadline
        );

        signer = _recover(digest, signature);
    }

    function verifyAuthorizedSigner(
        address verifyingContract,
        uint256 modelId,
        bytes32 profileId,
        bytes32 profileSpecHash,
        bytes32 evalHash,
        uint16 acc_bps,
        uint16 rob_bps,
        uint16 cal_bps,
        uint16 fair_bps,
        uint16 overall_bps,
        uint8 tier,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external view returns (address signer) {
        bytes32 digest = hashAttestation(
            verifyingContract,
            modelId,
            profileId,
            profileSpecHash,
            evalHash,
            acc_bps,
            rob_bps,
            cal_bps,
            fair_bps,
            overall_bps,
            tier,
            nonce,
            deadline
        );
        signer = _recover(digest, signature);
        require(authorized[signer], "EVAL_NOT_AUTHORIZED");
    }

    function _recover(bytes32 digest, bytes calldata signature) internal pure returns (address signer) {
        require(signature.length == 65, "BAD_SIG_LENGTH");

        bytes32 r;
        bytes32 s;
        uint8 v;

        assembly {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 0x20))
            v := byte(0, calldataload(add(signature.offset, 0x40)))
        }

        if (v < 27) {
            v += 27;
        }

        require(v == 27 || v == 28, "BAD_SIG_V");
        require(uint256(s) <= uint256(_SECP256K1N_HALF), "BAD_SIG_S");

        signer = ecrecover(digest, v, r, s);
        require(signer != address(0), "BAD_SIGNATURE");
    }
}
