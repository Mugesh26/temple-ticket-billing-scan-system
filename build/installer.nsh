; Custom NSIS include script for Temple Ticket Billing & Scan System
; Checks if PostgreSQL is installed on the system and warns the user if not found

!macro customInstall
  DetailPrint "Checking PostgreSQL prerequisite on target system..."
  
  ; Check common registry keys or folder paths for PostgreSQL
  ClearErrors
  ReadRegStr $0 HKLM "SOFTWARE\PostgreSQL\Installations" "Version"
  ${If} ${Errors}
    ; Check 64-bit registry view
    SetRegView 64
    ReadRegStr $0 HKLM "SOFTWARE\PostgreSQL\Installations" "Version"
    SetRegView 32
  ${EndIf}

  ${If} $0 == ""
    ; Check default installation directory
    ${If} ${FileExists} "C:\Program Files\PostgreSQL\*"
      DetailPrint "PostgreSQL directory detected in Program Files."
    ${Else}
      DetailPrint "Note: PostgreSQL was not detected in standard location."
      MessageBox MB_ICONINFORMATION|MB_OK "Note for Server Workstations:$\r$\n$\r$\nIf this computer is being set up as the MAIN SERVER PC, please ensure PostgreSQL 15 or 16 is installed and running.$\r$\n$\r$\n(If this PC is used in Client Mode for Gate scanning or Counter 2, local PostgreSQL is NOT required)."
    ${EndIf}
  ${Else}
    DetailPrint "PostgreSQL installation found: $0"
  ${EndIf}
!macroend
