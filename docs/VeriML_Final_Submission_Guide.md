# VeriML Final Submission Guide

This file is the packaging guide for the **full end-of-term project submission**.

## 1. Main items to submit

### A. Final project report
- `docs/VeriML_Final_Project_Report.pdf`

### B. Demo recording
- Record a walkthrough of the working system
- Suggested filename:
  - `VeriML_Final_Demo.mp4`

### C. Assignment 2 and Assignment 3 support documents
- `docs/VeriML_Assignment2_Whitepaper.pdf`
- `docs/VeriML_Assignment3_Technical_Note.pdf`
- `docs/VeriML_Assignment3_Wireframe.pdf`

### D. Source code repository contents
- `contracts/`
- `test/`
- `frontend/`
- `backend/`
- `profiles/`
- `scripts/`
- `hardhat.config.ts`
- `package.json`
- `tsconfig.json`
- `README.md`

### E. Supporting evidence
- `docs/assignment3_test_output.txt`
- `docs/assignment3_gas_metrics.json`

## 2. What not to include

Do not include bulky generated or install directories such as:
- `node_modules/`
- `frontend/node_modules/`
- `.git/`
- local cache/build folders that are not needed for grading

## 3. Suggested final ZIP contents

If you prepare a ZIP, the cleanest structure is:

```text
VeriML_Final_Submission/
├── docs/
│   ├── VeriML_Final_Project_Report.pdf
│   ├── VeriML_Assignment2_Whitepaper.pdf
│   ├── VeriML_Assignment3_Technical_Note.pdf
│   ├── VeriML_Assignment3_Wireframe.pdf
│   ├── assignment3_test_output.txt
│   └── assignment3_gas_metrics.json
├── contracts/
├── test/
├── frontend/
├── backend/
├── profiles/
├── scripts/
├── hardhat.config.ts
├── package.json
├── tsconfig.json
├── README.md
└── VeriML_Final_Demo.mp4
```

## 4. Pre-submission checklist

- [ ] `npm test` passes
- [ ] frontend runs locally
- [ ] final report PDF exists
- [ ] demo recording is complete
- [ ] wireframe PDF exists
- [ ] technical note PDF exists
- [ ] no unnecessary giant folders are included

## 5. Recommended demo content

The demo recording should show:
1. project introduction
2. local blockchain startup
3. contract deployment
4. frontend opened in browser
5. wallet connection
6. model submission
7. AI evaluation
8. posting evaluation on-chain
9. minting certification NFT
10. final on-chain status / summary

## 6. Important note

The course project submission is broader than Assignment 3. Assignment 3 is the implementation milestone, while the final project submission should include the **final report** and **demo recording** in addition to the already completed coding artifacts.