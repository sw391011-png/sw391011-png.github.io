/* PLC 닥터 v3 — 지멘스 드라이브 Fault/Alarm 코드 (공식 매뉴얼 파싱본)
   각 항목의 영문 원문과 쪽수는 아래 공식 PDF에서 직접 추출했습니다.
   모델 키는 per[m].d(출처 문서)로 나눕니다: g120c = G120C List Manual, g120 = CU240B-2/E-2 List Manual. */
(function(){
'use strict';
window.DRIVE_META = {
"models": [
{
"id": "v20",
"label": "V20"
},
{
"id": "g120",
"label": "G120"
},
{
"id": "g120c",
"label": "G120C"
},
{
"id": "s120",
"label": "S120"
},
{
"id": "s210",
"label": "S210"
},
{
"id": "v90",
"label": "V90"
}
],
"mlfb": [
{
"p": "6SL3210-5BB",
"m": "v20",
"n": "SINAMICS V20 (1AC 230V)"
},
{
"p": "6SL3210-5BE",
"m": "v20",
"n": "SINAMICS V20 (3AC 400V)"
},
{
"p": "6SL3210-5FB",
"m": "v90",
"n": "SINAMICS V90 (200V)"
},
{
"p": "6SL3210-5FE",
"m": "v90",
"n": "SINAMICS V90 (400V)"
},
{
"p": "6SL3210-5HB",
"m": "s210",
"n": "SINAMICS S210 (1AC 230V)"
},
{
"p": "6SL3210-5HE",
"m": "s210",
"n": "SINAMICS S210 (3AC 400V)"
},
{
"p": "6SL3210-1KE",
"m": "g120c",
"n": "SINAMICS G120C (컴팩트 일체형)"
},
{
"p": "6SL3210-1PE",
"m": "g120",
"n": "SINAMICS G120 PM240-2 파워모듈"
},
{
"p": "6SL3211-1PE",
"m": "g120",
"n": "SINAMICS G120 PM240-2 (푸시스루)"
},
{
"p": "6SL3244-0B",
"m": "g120",
"n": "SINAMICS G120 CU240B-2/CU240E-2 컨트롤유닛"
},
{
"p": "6SL3040",
"m": "s120",
"n": "SINAMICS S120 CU320-2/CU310-2 컨트롤유닛"
},
{
"p": "6SL3120",
"m": "s120",
"n": "SINAMICS S120 모터모듈(북사이즈)"
}
],
"docs": {
"s120": [
"SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf"
],
"g120c": [
"SINAMICS G120C List Manual (02/2023, A5E33840768)",
"https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf"
],
"cu240be": [
"SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf"
],
"s210": [
"SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf"
],
"v90": [
"SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf"
],
"v20f": [
"SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf"
],
"v20a": [
"SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf"
]
},
"counts": {
"cards": 257,
"detail": 56,
"fault": 200,
"alarm": 57
}
};
window.DRIVE_CODES = [
{
"id": "drive-a01009",
"cat": "drive",
"type": "alarm",
"codes": [
"A01009",
"A1009",
"01009"
],
"title": "CU: 컨트롤모듈 과열",
"en": "CU: Control module overtemperature",
"sub": "G120C · S210",
"meaning": "컨트롤유닛 온도가 높습니다. 캐비닛 환기를 확인합니다.",
"cls": "Overtemperature of the electronic components (6)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "a01009",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 658
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 544
}
],
"per": {
"s210": {
"t": "CU: Control module overtemperature",
"pg": 544,
"c": "The temperature (r0037[0]) of the control module (Control Unit) has exceeded the specified limit value.",
"r": "- check the air intake for the Control Unit. - check the Control Unit fan. Note: The alarm is automatically withdrawn once the limit value has been fallen below.",
"cls": "Overtemperature of the electronic components (6)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "CU: Control module overtemperature",
"pg": 658,
"c": "The temperature on the control module (Control Unit) has exceeded the specified temperature limit value.",
"r": "- Check the air intake for the Control Unit. - Check the Control Unit fan. Note: The alarm is automatically withdrawn once the limit value has been fallen below.",
"cls": "Overtemperature of the electronic components (6)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a01028",
"cat": "drive",
"type": "alarm",
"codes": [
"A01028",
"A1028",
"01028"
],
"title": "구성 오류",
"en": "Configuration error",
"sub": "G120C",
"meaning": "구성(설정)이 실제와 맞지 않습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c"
],
"fam": "cu",
"slug": "a01028",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 661
}
],
"per": {
"g120c": {
"t": "Configuration error",
"pg": 661,
"c": "The parameterization that was downloaded was generated with a different module type (Order No., MLFB).",
"r": "Save parameters in a non-volatile fashion (p0971 = 1).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a01035",
"cat": "drive",
"type": "alarm",
"codes": [
"A01035",
"A1035",
"01035"
],
"title": "ACX: 파라미터 백업 파일 손상",
"en": "ACX: Parameter back-up file corrupted",
"sub": "G120C · S210",
"meaning": "파라미터 백업 파일이 손상됐습니다.",
"cls": "Hardware/software error (1)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "a01035",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 662
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 548
}
],
"per": {
"s210": {
"t": "ACX: Parameter back-up file corrupted",
"pg": 548,
"c": "When the Control Unit is booted, no complete data set was found from the parameter back-up files. The last time that the parameterization was saved, it was not completely carried out. It is possible that the backup was interrupted by switching off or withdrawing the memory card. Alarm value (r2124, interpret hexadecimal): ddccbbaa hex: aa = 01 hex: Power up was realized without data backup. The drive is in the factory setting. aa = 02 hex: The last available backup data record was loaded. The parameterization must be checked. It is recommended that the parameterization is downloaded again. dd, cc, bb: Only for internal Siemens troubleshooting. See also: p0977 (Save all parameters)",
"r": "- download the project again using the commissioning tool. - save all parameters (p0977 = 1 or \"copy RAM to ROM\"). See also: p0977 (Save all parameters)",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "ACX: Parameter back-up file corrupted",
"pg": 662,
"c": "When the Control Unit is booted, no complete data set was found from the parameter back-up files. The last time that the parameterization was saved, it was not completely carried out. It is possible that the backup was interrupted by switching off or withdrawing the memory card. Alarm value (r2124, interpret hexadecimal): ddccbbaa hex: aa = 01 hex: Power up was realized without data backup. The drive is in the factory setting. aa = 02 hex: The last available internal backup data record was loaded. The parameterization must be checked. It is recommended that the parameterization is downloaded again. aa = 03 hex: The last available data record from the memory card was loaded. The parameterization must be checked. aa = 04 hex: An invalid data backup was loaded from the memory card into the drive. The drive is in the factory setting. dd, cc, bb: Only for internal Siemens troubleshooting. See also: p0971 (Save parameters)",
"r": "- Download the project again with the commissioning software. - Save all parameters (p0971 = 1 or \"copy RAM to ROM\").",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a01045",
"cat": "drive",
"type": "alarm",
"codes": [
"A01045",
"A1045",
"01045"
],
"title": "구성 데이터 무효",
"en": "Configuring data invalid",
"sub": "G120C · S210",
"meaning": "구성 데이터가 유효하지 않습니다.",
"cls": "Hardware/software error (1)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "a01045",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 666
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 553
}
],
"per": {
"s210": {
"t": "CU: Configuring data invalid",
"pg": 553,
"c": "An error was detected when evaluating the parameter files PSxxxyyy.ACX, PTxxxyyy.ACX, CAxxxyyy.ACX, or CCxxxyyy.ACX saved in the non-volatile memory. Because of this, under certain circumstances, several of the saved parameter values were not able to be accepted. Alarm value (r2124, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- Restore the factory setting (p0976 = 1) and reload the project into the converter. Then save the parameterization using the \"Copy RAM to ROM\" or with p0977 = 1. This overwrites the incorrect parameter files in the non-volatile memory – and this alarm is withdrawn.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Configuring data invalid",
"pg": 666,
"c": "An error was detected when evaluating the parameter files PSxxxyyy.ACX, PTxxxyyy.ACX, CAxxxyyy.ACX, or CCxxxyyy.ACX saved in the non-volatile memory. Because of this, under certain circumstances, several of the saved parameter values were not able to be accepted. Also see r9406 up to r9408. Alarm value (r2124, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- Check the parameters displayed in r9406 up to r9408, and correct these if required. - Restore the factory setting using (p0970 = 1) and re-load the project into the drive unit. Then save the parameterization in STARTER using the function \"Copy RAM to ROM\" or with p0971 = 1. This overwrites the incorrect parameter files in the non-volatile memory – and the alarm is withdrawn. See also: r9406 (PS file parameter number parameter not transferred), r9407 (PS file parameter index parameter not transferred), r9408 (PS file fault code parameter not transferred)",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a01066",
"cat": "drive",
"type": "alarm",
"codes": [
"A01066",
"A1066",
"01066"
],
"title": "버퍼 메모리 70% 도달",
"en": "Buffer memory: 70% fill level reached or exceeded",
"sub": "G120C",
"meaning": "고장/알람 버퍼가 70% 찼습니다.",
"cls": "General drive fault (19)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c"
],
"fam": "cu",
"slug": "a01066",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 667
}
],
"per": {
"g120c": {
"t": "Buffer memory: 70% fill level reached or exceeded",
"pg": 667,
"c": "The non-volatile buffer memory for parameter changes is filled to at least 70%. This can also occur if the buffer memory is active (p0014 = 1) and parameters are continually changed via a fieldbus system.",
"r": "If required, deactivate and clear the buffer memory (p0014 = 0). If required, clear the buffer memory (p0014 = 2). In the following cases, the entries in the buffer memory are transferred into the ROM and then the buffer memory is cleared: - p0971 = 1 - Switch-off/switch-on Control Unit",
"cls": "General drive fault (19)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a01069",
"cat": "drive",
"type": "alarm",
"codes": [
"A01069",
"A1069",
"01069"
],
"title": "파라미터 백업-장치 불일치",
"en": "Parameter backup and device incompatible",
"sub": "G120C · S210",
"meaning": "백업한 파라미터와 현재 장치가 맞지 않습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "a01069",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 668
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 554
}
],
"per": {
"s210": {
"t": "Parameter backup and device incompatible",
"pg": 554,
"c": "The parameter backup on the memory card and the drive unit do not match. The module boots with the factory settings. Example: Devices A and B. are not compatible and a memory card with the parameter backup for device A is inserted in device B.",
"r": "- insert a memory card with compatible parameter backup and carry out a POWER ON. - insert a memory card without parameter backup and carry out a POWER ON. - save the parameters (p0977 = 1).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Parameter backup and device incompatible",
"pg": 668,
"c": "The parameter backup on the memory card and the drive unit do not match. The module boots with the factory settings. Example: Devices A and B. are not compatible and a memory card with the parameter backup for device A is inserted in device B.",
"r": "- Insert a memory card with compatible parameter backup and carry out a POWER ON. - Insert a memory card without parameter backup and carry out a POWER ON. - If required, withdraw the memory card and carry out POWER ON. - Save the parameters (p0971 = 1).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a01590",
"cat": "drive",
"type": "alarm",
"codes": [
"A01590",
"A1590",
"01590"
],
"title": "드라이브: 모터 정비 주기 도래",
"en": "Drive: Motor maintenance interval expired",
"sub": "G120C · S120 · S210",
"meaning": "모터 정비 주기(p0650 등)가 만료됐습니다.",
"cls": "General drive fault (19)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "cu",
"slug": "a01590",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 673
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2337
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 559
}
],
"per": {
"s120": {
"t": "Drive: Motor maintenance interval expired",
"pg": 2337,
"c": "The selected service/maintenance interval for this motor was reached. Alarm value (r2124, interpret decimal): Motor data set number. See also: p0650 (Actual motor operating hours), p0651 (Motor operating hours maintenance interval)",
"r": "carry out service/maintenance and reset the service/maintenance interval (p0651).",
"cls": "General drive fault (19)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Drive: Motor maintenance interval expired",
"pg": 559,
"c": "The selected service/maintenance interval for this motor was reached. Alarm value (r2124, interpret decimal): Motor data set number.",
"r": "carry out service/maintenance and reset the service/maintenance interval (p0651).",
"cls": "General drive fault (19)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Drive: Motor maintenance interval expired",
"pg": 673,
"c": "The selected service/maintenance interval for this motor was reached. Alarm value (r2124, interpret decimal): Motor data set number. See also: p0650 (Actual motor operating hours), p0651 (Motor operating hours maintenance interval)",
"r": "Carry out service/maintenance and reset the service/maintenance interval.",
"cls": "General drive fault (19)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a01900",
"cat": "comm",
"type": "alarm",
"codes": [
"A01900",
"A1900",
"01900"
],
"title": "PROFIBUS: 구성 텔레그램 오류",
"en": "PROFIBUS: Configuration telegram error",
"sub": "G120C · S120 · S210",
"meaning": "PROFIBUS 구성 텔레그램에 오류가 있습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "comm",
"slug": "a01900",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 686
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2416
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 595
}
],
"per": {
"s120": {
"t": "PB/PN: Configuration telegram error",
"pg": 2416,
"c": "A controller attempts to establish a connection using an incorrect configuring telegram. Alarm value (r2124, interpret decimal): 1: Connection established to more drive objects than configured in the device. The drive objects for process data exchange and their sequence are defined in p0978. 2: Too many PZD data words for output or input to a drive object. The number of possible PZD items in a drive object is determined by the number of indices in r2050/p2051. 3: Uneven number of bytes for input or output. 4: Setting data for synchronization not accepted. For more information, see A01902. 211: Unknown parameterizing block. 223: Clock synchronization for the PZD interface set in p8815[0] is not permissible. More than one PZD interface is operated in clock synchronism. 253: PN Shared Device: Illegal mixed configuration of PROFIsafe and PZD. 254: PN Shared Device: Illegal double assignment of a slot/subslot. 255: PN: Configured drive object and existing drive object do not match. 500: Illegal PROFIsafe configuration for the interface set in p8815[1]. More than one PZD interface is operated with PROFIsafe. 501: PROFIsafe parameter error (e.g. F_dest). 502: PROFIsafe telegram does not m",
"r": "Check the bus configuration on the master and the slave sides. Re alarm value = 1, 2: - Check the list of the drive objects with process data exchange (p0978). Note: With p0978[x] = 0, all of the following drive objects in the list are excluded from the process data exchange. Re alarm value = 2: - Check the number of data words for output and input to a drive object. Re alarm value = 211: - Ensure offline version <= online version. Re alarm value = 223, 500: - Check the setting in p8839 and p8815. - Check for inserted but not configured CBE20. - Ensure that only one PZD interface is operated in clock synchronism or with PROFIsafe. Re alarm value = 255: - Check configured drive objects. Re alarm value = 501: - Check the set PROFIsafe address (p9610). Re alarm value = 502: - Check the set PROFIsafe telegram (p60022, p9611).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "PN: Configuration telegram error",
"pg": 595,
"c": "A controller attempts to establish a connection using an incorrect configuring telegram. Alarm value (r2124, interpret decimal): 1: Connection established to more drive objects than configured in the device. The drive objects for process data exchange and their sequence are defined in p0978. 2: Too many PZD data words for output or input to a drive object. The number of possible PZD items in a drive object is determined by the number of indices in r2050/p2051. 3: Uneven number of bytes for input or output. 4: Setting data for synchronization not accepted. For more information, see A01902. 211: Unknown parameterizing block. 223: Clock synchronization for the PZD interface set in p8815[0] is not permissible. More than one PZD interface is operated in clock synchronism. 253: PN Shared Device: Illegal mixed configuration of PROFIsafe and PZD. 254: PN Shared Device: Illegal double assignment of a slot/subslot. 255: PN: Configured drive object and existing drive object do not match. 256: PN: configured telegram cannot be set. 257: PN Shared Device: Too many PZD data words for the output or input in the overall device. 500: Illegal PROFIsafe configuration for the interface set in p8815[1]",
"r": "Check the bus configuration on the master and the slave sides. For alarm value = 1, 2: - check the list of the drive objects with process data exchange (p0978). Note: With p0978[x] = 0, all of the following drive objects in the list are excluded from the process data exchange. For alarm value = 2: - check the number of data words for output and input to a drive object. For alarm value = 211: - Ensure offline version <= online version. For alarm value = 223, 500: - check the setting in p8839 and p8815. - check for inserted but not configured CBE20. - ensure that only one PZD interface is operated in clock synchronism or with PROFIsafe. For alarm value = 255: - check configured drive objects. For alarm value = 256: - check the configured telegram. For alarm value = 257: - check the number of data words for output and input to the complete device. For alarm value = 501: - check the set PROFIsafe address (p9610). For alarm value = 502: - check the set PROFIsafe telegram (p60022, p9611).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "PROFIBUS: Configuration telegram error",
"pg": 686,
"c": "A PROFIBUS master attempts to establish a connection using an incorrect configuring telegram. Alarm value (r2124, interpret decimal): 2: Too many PZD data words for input or output. The number of possible PZD is specified by the number of indices in r2050/p2051. 3: Uneven number of bytes for input or output. 211: Unknown parameterizing block. 501: PROFIsafe parameter error (e.g. F_dest). Additional values: Only for internal Siemens troubleshooting.",
"r": "Check the bus configuration on the master and device sides. For alarm value = 2: Check the number of data words for input and output. For alarm value = 211: Ensure offline version <= online version. For alarm value = 501: Check the set PROFIsafe address (p9610).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a01920",
"cat": "comm",
"type": "alarm",
"codes": [
"A01920",
"A1920",
"01920"
],
"title": "PROFIBUS: 사이클릭 연결 중단",
"en": "PROFIBUS: Interruption cyclic connection",
"sub": "G120C · S120",
"meaning": "PROFIBUS 사이클릭 연결이 끊겼습니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "comm",
"slug": "a01920",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 687
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2421
}
],
"per": {
"s120": {
"t": "PROFIBUS: Interruption cyclic connection",
"pg": 2421,
"c": "The cyclic connection to the PROFIBUS master is interrupted.",
"r": "Establish the PROFIBUS connection and activate the PROFIBUS master in the cyclic mode. Note: If there is no communication to a higher-level control system, then p2030 should be set = 0 to suppress this message. See also: p2030 (Field bus int protocol selection)",
"cls": "Communication error to the higher-level control system (9)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "PROFIBUS: Interruption cyclic connection",
"pg": 687,
"c": "The cyclic connection to the PROFIBUS master is interrupted.",
"r": "Establish the PROFIBUS connection and activate the PROFIBUS master in the cyclic mode. Note: If there is no communication to a higher-level control system, then p2030 should be set = 0 to suppress this message. See also: p2030 (Field bus interface protocol selection)",
"cls": "Communication error to the higher-level control system (9)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a05000",
"cat": "drive",
"type": "alarm",
"codes": [
"A05000",
"A5000",
"05000"
],
"title": "전력부: 방열판 과열(경고)",
"en": "Power unit: Overtemperature heat sink AC inverter",
"sub": "G120C · S120 · S210",
"meaning": "방열판 온도가 경고 임계에 도달했습니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "drive",
"slug": "a05000",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 694
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2449
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 601
}
],
"per": {
"s120": {
"t": "Power unit: Overtemperature heat sink AC inverter",
"pg": 2449,
"c": "The alarm threshold for overtemperature at the inverter heat sink has been reached. The response is set using p0290. If the temperature of the heat sink increases by an additional 5 K, then fault F30004 is initiated.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - have the load conditions and the load duty cycle been appropriately dimensioned? - has the cooling failed?",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Power unit: Overtemperature heat sink AC inverter",
"pg": 601,
"c": "The alarm threshold for overtemperature at the inverter heat sink has been reached. The response is set using p0290. If the heat sink temperature exceeds the value set in p0292[0], then fault F30004 is output.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - have the load conditions and the load duty cycle been appropriately dimensioned? - has the cooling failed?",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Power unit: Overtemperature heat sink AC inverter",
"pg": 694,
"c": "The alarm threshold for overtemperature at the inverter heat sink has been reached. The response is set using p0290. If the heat sink temperature exceeds the value set in p0292[0], then fault F30004 is output.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - have the load conditions and the load duty cycle been appropriately dimensioned? - has the cooling failed?",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a05001",
"cat": "drive",
"type": "alarm",
"codes": [
"A05001",
"A5001",
"05001"
],
"title": "전력부: IGBT 칩 과열(경고)",
"en": "Power unit: Overtemperature depletion layer chip",
"sub": "G120C · S120 · S210",
"meaning": "공핍층(칩) 온도가 경고 임계에 도달했습니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "drive",
"slug": "a05001",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 694
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2450
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 601
}
],
"per": {
"s120": {
"t": "Power unit: Overtemperature depletion layer chip",
"pg": 2450,
"c": "Alarm threshold for overtemperature of the power semiconductor in the AC converter has been reached. Note: - The response is set using p0290. - If the depletion layer temperature increases by an additional 15 K, then fault F30025 is triggered.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - have the load conditions and the load duty cycle been appropriately dimensioned? - has the cooling failed? - pulse frequency too high? See also: r0037, p0290",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Power unit: Overtemperature depletion layer chip",
"pg": 601,
"c": "Alarm threshold for overtemperature of the power semiconductor in the AC converter has been reached. Note: - the response is set using p0290. - if the temperature of the barrier layer increases by the value set in p0292[1], then fault F30025 is initiated.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - have the load conditions and the load duty cycle been appropriately dimensioned? - has the cooling failed? - pulse frequency too high? See also: r0037 (Drive temperatures)",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Power unit: Overtemperature depletion layer chip",
"pg": 694,
"c": "Alarm threshold for overtemperature of the power semiconductor in the AC converter has been reached. Note: - the response is set using p0290. - if the temperature of the barrier layer increases by the value set in p0292[1], then fault F30025 is initiated.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - have the load conditions and the load duty cycle been appropriately dimensioned? - has the cooling failed? - pulse frequency too high? See also: r0037 (Power unit temperatures), p0290 (Power unit overload response)",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a05002",
"cat": "drive",
"type": "alarm",
"codes": [
"A05002",
"A5002",
"05002"
],
"title": "전력부: 흡기 온도 높음(경고)",
"en": "Power unit: Air intake overtemperature",
"sub": "G120C · S120",
"meaning": "흡기 온도가 높습니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a05002",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 694
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2450
}
],
"per": {
"s120": {
"t": "Power unit: Air intake overtemperature",
"pg": 2450,
"c": "The alarm threshold for the air intake overtemperature has been reached. For air-cooled power units, the threshold is 42 °C (hysteresis 2 K). The response is set using p0290. If the air intake temperature increases by an additional 13 K, then fault F30035 is output.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - has the fan failed? Check the direction of rotation.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Power unit: Air intake overtemperature",
"pg": 694,
"c": "For chassis power units, the following applies: The alarm threshold for the air intake overtemperature has been reached. For air-cooled power units, the threshold is 42 °C (hysteresis 2 K). The response is set using p0290. If the air intake temperature increases by an additional 13 K, then fault F30035 is output.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - has the fan failed? Check the direction of rotation.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a05004",
"cat": "drive",
"type": "alarm",
"codes": [
"A05004",
"A5004",
"05004"
],
"title": "전력부: 정류부 과열(경고)",
"en": "Power unit: Rectifier overtemperature",
"sub": "G120C · S120",
"meaning": "정류부 온도가 경고 임계에 도달했습니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a05004",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 694
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2451
}
],
"per": {
"s120": {
"t": "Power unit: Rectifier overtemperature",
"pg": 2451,
"c": "The alarm threshold for the overtemperature of the rectifier has been reached. The response is set using p0290. If the temperature of the rectifier increases by an additional 5 K, then fault F30037 is triggered.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - have the load conditions and the load duty cycle been appropriately dimensioned? - has the fan failed? Check the direction of rotation. - has a phase of the line supply failed? - is an arm of the supply (incoming) rectifier defective?",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Power unit: Rectifier overtemperature",
"pg": 694,
"c": "The alarm threshold for the overtemperature of the rectifier has been reached. The response is set using p0290. If the temperature of the rectifier increases by an additional 5 K, then fault F30037 is triggered.",
"r": "Check the following: - is the ambient temperature within the defined limit values? - have the load conditions and the load duty cycle been appropriately dimensioned? - has the fan failed? Check the direction of rotation. - has a phase of the line supply failed? - is an arm of the supply (incoming) rectifier defective?",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a05006",
"cat": "drive",
"type": "alarm",
"codes": [
"A05006",
"A5006",
"05006"
],
"title": "전력부: 열 모델 과열(경고)",
"en": "Power unit: Overtemperature thermal model",
"sub": "G120C · S120 · S210",
"meaning": "열 모델 계산값이 경고 임계에 도달했습니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "drive",
"slug": "a05006",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 695
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2452
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 602
}
],
"per": {
"s120": {
"t": "Power unit: Overtemperature thermal model",
"pg": 2452,
"c": "The temperature difference between the chip and heat sink has exceeded the permissible limit value (blocksize power units only). Depending on p0290, an appropriate overload response is initiated. See also: r0037",
"r": "Not necessary. The alarm disappears automatically once the limit value is undershot. Note: If the alarm does not disappear automatically and the temperature continues to rise, this can result in fault F30024. See also: p0290 (Power unit overload response)",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Power unit: Overtemperature thermal model",
"pg": 602,
"c": "The temperature difference between the chip and heat sink has exceeded the permissible limit value (blocksize power units only). Depending on p0290, an appropriate overload response is initiated. See also: r0037 (Drive temperatures)",
"r": "Not necessary. This alarm is automatically withdrawn once the limit value has been fallen below. Note: If the alarm is not automatically withdrawn and the temperature continues to rise, this can result in fault F30024.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Power unit: Overtemperature thermal model",
"pg": 695,
"c": "The temperature difference between the chip and heat sink has exceeded the permissible limit value (blocksize power units only). Depending on p0290, an appropriate overload response is initiated. See also: r0037 (Power unit temperatures)",
"r": "Not necessary. The alarm disappears automatically once the limit value is undershot. Note: If the alarm does not disappear automatically and the temperature continues to rise, this can result in fault F30024. See also: p0290 (Power unit overload response)",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07012",
"cat": "drive",
"type": "alarm",
"codes": [
"A07012",
"A7012",
"07012"
],
"title": "드라이브: 모터 열모델1/3 과열(경고)",
"en": "Drive: Motor temperature model 1/3 overtemperature",
"sub": "G120C · S120 · S210",
"meaning": "온도 모델 기반 모터 과열 경고입니다.",
"cls": "Motor overload (8)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "drive",
"slug": "a07012",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 696
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2478
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 603
}
],
"per": {
"s120": {
"t": "Drive: Motor temperature model 1/3 overtemperature",
"pg": 2478,
"c": "The motor temperature model 1/3 identified that the alarm threshold was exceeded. Hysteresis:2K. Alarm value (r2124, interpret decimal): 200: Motor temperature model 1 (I2t): Temperature too high (p0605). 300: Motor temperature model 3: Temperature too high (p5398). See also: r0034, p0351, p0605, p0611, p0612",
"r": "- check the motor load and if required, reduce. - check the motor ambient temperature. - check activation of the motor temperature model (p0612). Motor temperature model 1 (I2t): - check the thermal time constant (p0611). - check the alarm threshold (p0605). Motor temperature model 3: - check the motor type. - check the alarm threshold (p5398). - check the model parameters. See also: r0034, p0351, p0605, p0611, p0612, r5397",
"cls": "Motor overload (8)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Drive: Motor temperature model 1/3 overtemperature",
"pg": 603,
"c": "The motor temperature model 1/3 identified that the alarm threshold was exceeded. Hysteresis:2K Alarm value (r2124, interpret decimal): 200: Motor temperature model 1 (I2t): temperature too high. 300: Motor temperature model 3: temperature too high. See also: r0034 (Motor utilization thermal), p0613 (Motor temperature model ambient temperature)",
"r": "- check the motor load and if required, reduce. - check the motor ambient temperature. See also: r0034 (Motor utilization thermal)",
"cls": "Motor overload (8)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Drive: Motor temperature model 1/3 overtemperature",
"pg": 696,
"c": "The motor temperature model 1/3 identified that the alarm threshold was exceeded. Hysteresis:2K. Alarm value (r2124, interpret decimal): 200: Motor temperature model 1 (I2t): temperature too high. 300: Motor temperature model 3: temperature too high. See also: r0034 (Motor utilization thermal), p0605 (Mot_temp_mod 1/2/sensor threshold and temperature value), p0611 (I2t motor model thermal time constant), p0612 (Mot_temp_mod activation), p0613 (Mot_temp_mod 1/3 ambient temperature)",
"r": "- check the motor load and if required, reduce. - check the motor ambient temperature. - check activation of the motor temperature model (p0612). Motor temperature model 1 (I2t): - check the thermal time constant (p0611). - check alarm threshold. Motor temperature model 3: - check the motor type. - check alarm threshold. - check the model parameters. See also: r0034 (Motor utilization thermal), p0605 (Mot_temp_mod 1/2/sensor threshold and temperature value), p0611 (I2t motor model thermal time constant), p0612 (Mot_temp_mod activation), r5397 (Mot_temp_mod 3 ambient temperature image p0613)",
"cls": "Motor overload (8)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07015",
"cat": "drive",
"type": "alarm",
"codes": [
"A07015",
"A7015",
"07015"
],
"title": "드라이브: 모터 온도센서 경고",
"en": "Drive: Motor temperature sensor alarm",
"sub": "G120C · S120",
"meaning": "모터 온도센서 값이 경고 범위입니다.",
"cls": "External measured value / signal state outside the permissible range (16)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a07015",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 697
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2479
}
],
"per": {
"s120": {
"t": "Drive: Motor temperature sensor alarm",
"pg": 2479,
"c": "An error was detected when evaluating the temperature sensor set in p0600 and p0601. With the fault, the time in p0607 is started. If the fault is still present after this time has expired, then fault F07016 is output; however, at the earliest, 50 ms after alarm A07015. Possible causes: - wire breakage or sensor not connected (KTY: R > 1630 Ohm). - measured resistance too low (PTC: R < 20 Ohm, KTY: R < 50 Ohm). Alarm value (r2124, interpret decimal): - if SME/TM120 is selected (p0601 = 10, 11), this is the number of the temperature channel leading to the message.",
"r": "- make sure that the sensor is connected correctly. - check the parameterization (p0600, p0601). See also: r0035, p0600, p0601, p0607",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Drive: Motor temperature sensor alarm",
"pg": 697,
"c": "An error was detected when evaluating the temperature sensor set in p0601. With the fault, the time in p0607 is started. If the fault is still present after this time has expired, then fault F07016 is output; however, at the earliest, 50 ms after alarm A07015. Possible causes: - wire breakage or sensor not connected (KTY: R > 2120 Ohm, PT1000: R > 2120 Ohm). - measured resistance too low (PTC: R < 20 Ohm, KTY: R < 50 Ohm, PT1000: R < 603 Ohm).",
"r": "- make sure that the sensor is connected correctly. - check the parameterization (p0601). See also: r0035 (Motor temperature), p0601 (Motor temperature sensor type), p0607 (Temperature sensor fault timer)",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07200",
"cat": "drive",
"type": "alarm",
"codes": [
"A07200",
"A7200",
"07200"
],
"title": "드라이브: 마스터 제어 ON 명령 있음",
"en": "Drive: Master control ON command present",
"sub": "G120C · S120 · S210",
"meaning": "PLC 마스터 제어 ON 명령이 들어와 있습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "drive",
"slug": "a07200",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 700
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2486
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 605
}
],
"per": {
"s120": {
"t": "Drive: Master control ON command present",
"pg": 2486,
"c": "The ON/OFF1 command is present (no 0 signal). The command is either influenced via binector input p0840 (current CDS) or control word bit 0 via the master control.",
"r": "Switch the signal via binector input p0840 (current CDS) or control word bit 0 via the master control to 0.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Drive: Master control ON command present",
"pg": 605,
"c": "The ON/OFF1 command is present (no 0 signal). The command is either influenced via binector input p0840 (current CDS) or control word bit 0 via the master control.",
"r": "Switch the signal via binector input p0840 (current CDS) or control word bit 0 via the master control to 0.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Drive: Master control ON command present",
"pg": 700,
"c": "The ON/OFF1 command is present (no 0 signal). The command is either influenced via binector input p0840 (current CDS) or control word bit 0 via the master control.",
"r": "Switch the signal via binector input p0840 (current CDS) or control word bit 0 via the master control to 0.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07321",
"cat": "drive",
"type": "alarm",
"codes": [
"A07321",
"A7321",
"07321"
],
"title": "드라이브: 자동 재시동 동작",
"en": "Drive: Automatic restart active",
"sub": "G120C · S120",
"meaning": "자동 재시동(auto restart)이 동작 중입니다.",
"cls": "Application/technological function faulted (17)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a07321",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 701
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2488
}
],
"per": {
"s120": {
"t": "Drive: Automatic restart active",
"pg": 2488,
"c": "The automatic restart (AR) is active. When the line supply returns and/or the causes of the existing faults are removed the drive is automatically restarted. The pulses are enabled and the motor starts to rotate.",
"r": "- the automatic restart (AR) should, if required, be inhibited (p1210 = 0). - an automatic restart can be directly interrupted by withdrawing the power-on command (BI: p0840).",
"cls": "Application / technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Drive: Automatic restart active",
"pg": 701,
"c": "The automatic restart (AR) is active. When the line supply returns and/or the causes of the existing faults are removed the drive is automatically restarted. The pulses are enabled and the motor starts to rotate. For p1210 = 26, restarting is realized with the delayed setting of the ON command.",
"r": "- the automatic restart (AR) should, if required, be inhibited (p1210 = 0). - an automatic restart can be directly interrupted by withdrawing the switch-on command (BI: p0840). - for p1210 = 26: by withdrawing the OFF2- / OFF3 command.",
"cls": "Application/technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07400",
"cat": "drive",
"type": "alarm",
"codes": [
"A07400",
"A7400",
"07400"
],
"title": "드라이브: DC링크 최대전압 제어 동작",
"en": "Drive: DC link voltage maximum controller active",
"sub": "G120C · S120",
"meaning": "DC링크 전압이 상한에 닿아 Vdc_max 컨트롤러가 감속 램프를 자동으로 늘렸습니다. 설정 속도와 실제 속도 사이에 편차가 생깁니다.",
"cls": "Application/technological function faulted (17)",
"react": "NONE",
"ack": "없음(자동 소멸)",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a07400",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 702
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2491
}
],
"per": {
"s120": {
"t": "Drive: DC link voltage maximum controller active",
"pg": 2491,
"c": "The DC link voltage controller has been activated because of the upper switch-in threshold (p1244). A system deviation can occur between the setpoint and actual speed. See also: r0056 (Status word, closed-loop control), p1240 (Vdc controller or Vdc monitoring configuration)",
"r": "Not necessary. This alarm automatically disappears after the upper threshold has been distinctly undershot. Otherwise, apply the following measures: - use a Braking Module or regenerative feedback unit. - increase the ramp-down times (p1121, p1135). - shut down the Vdc_max controller (p1240 = 0).",
"cls": "Application / technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Drive: DC link voltage maximum controller active",
"pg": 702,
"c": "The DC link voltage controller has been activated because the upper switch-in threshold has been exceeded (r1242, r1282). The ramp-down times are automatically increased in order to maintain the DC link voltage (r0070) within the permissible limits. There is a system deviation between the setpoint and actual speeds. When the DC link voltage controller is switched out (disabled), this is the reason that the ramp-function generator output is set to the speed actual value. See also: r0056 (Status word, closed-loop control), p1240 (Vdc controller configuration (vector control)), p1280 (Vdc controller configuration (U/f))",
"r": "If the controller is not to intervene: - increase the ramp-down times. - switch off the Vdc_max controller (p1240 = 0 for vector control, p1280 = 0 for U/f control). If the ramp-down times are not to be changed: - use a chopper or regenerative feedback unit.",
"cls": "Application/technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": [],
"causes": [
"감속 램프가 짧아 회생 에너지가 몰림",
"부하가 계속 모터를 돌리는 회생 상태"
],
"steps": [
"감속 시간을 늘립니다.",
"원하지 않으면 Vdc_max를 끕니다(p1240=0 벡터, p1280=0 U/f).",
"램프를 바꿀 수 없으면 제동초퍼/회생 유닛을 검토합니다."
],
"tia": "Startdrive → r1242, r1282, p1240/p1280.",
"params": [
"r1242",
"r1282",
"p1240",
"p1280"
],
"detail": 1
},
{
"id": "drive-a07401",
"cat": "drive",
"type": "alarm",
"codes": [
"A07401",
"A7401",
"07401"
],
"title": "드라이브: DC링크 최대전압 제어 해제",
"en": "Drive: DC link voltage maximum controller deactivated",
"sub": "G120C · S120",
"meaning": "Vdc_max 제어기가 비활성 상태입니다.",
"cls": "Application/technological function faulted (17)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a07401",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 702
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2492
}
],
"per": {
"s120": {
"t": "Drive: DC link voltage maximum controller de-activated",
"pg": 2492,
"c": "The Vdc_max controller can no longer maintain the DC link voltage (r0070) below the limit value (r1242, r1282) and was therefore switched out (disabled). - the line supply voltage is permanently higher than specified for the power unit. - the motor is permanently in the regenerative mode as a result of a load that is driving the motor.",
"r": "- check whether the input voltage is within the permissible range (if required, increase the value in p0210). - check whether the load duty cycle and load limits are within the permissible limits.",
"cls": "Application / technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Drive: DC link voltage maximum controller deactivated",
"pg": 702,
"c": "The Vdc_max controller can no longer maintain the DC link voltage (r0070) below the limit value (r1242, r1282) and was therefore switched out (disabled). - the line supply voltage is permanently higher than specified for the power unit. - the motor is permanently in the regenerative mode as a result of a load that is driving the motor.",
"r": "- check whether the input voltage is within the permissible range (if required, increase the value in p0210). - check whether the load duty cycle and load limits are within the permissible limits.",
"cls": "Application/technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07402",
"cat": "drive",
"type": "alarm",
"codes": [
"A07402",
"A7402",
"07402"
],
"title": "드라이브: DC링크 최소전압 제어 동작",
"en": "Drive: DC link voltage minimum controller active",
"sub": "G120C · S120",
"meaning": "Vdc_min 제어기가 동작 중입니다(정전 보상).",
"cls": "Application/technological function faulted (17)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a07402",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 703
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2492
}
],
"per": {
"s120": {
"t": "Drive: DC link voltage minimum controller active",
"pg": 2492,
"c": "The DC link voltage controller has been activated due to the lower switch-in threshold (p1248). A system deviation can occur between the setpoint and actual speed. A possible cause can be e.g. that the line supply has failed. See also: r0056 (Status word, closed-loop control), p1240 (Vdc controller or Vdc monitoring configuration), p1248 (DC link voltage threshold lower)",
"r": "Not necessary. This alarm automatically disappears after the lower threshold has been distinctly exceeded. Otherwise, apply the following measures: - check the line supply and infeed. - increase the ramp-up times (p1120). - shut down the Vdc_min controller (p1240 = 0).",
"cls": "Application / technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Drive: DC link voltage minimum controller active",
"pg": 703,
"c": "The DC link voltage controller has been activated as the lower switch-in threshold has been undershot (r1246, r1286). The kinetic energy of the motor is used to buffer the DC link. The drive is therefore braked. See also: r0056 (Status word, closed-loop control), p1240 (Vdc controller configuration (vector control)), p1280 (Vdc controller configuration (U/f))",
"r": "The alarm disappears when power supply returns.",
"cls": "Application/technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07409",
"cat": "drive",
"type": "alarm",
"codes": [
"A07409",
"A7409",
"07409"
],
"title": "드라이브: U/f 전류제한 제어 동작",
"en": "Drive: U/f control, current limiting controller active",
"sub": "G120C · S120",
"meaning": "U/f 운전 중 전류 제한 제어기가 동작했습니다.",
"cls": "Application/technological function faulted (17)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a07409",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 703
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2494
}
],
"per": {
"s120": {
"t": "Drive: U/f control, current limiting controller active",
"pg": 2494,
"c": "The current limiting controller of the U/f control was activated because the current limit was exceeded.",
"r": "The alarm automatically disappears after one of the following measures: - increase current limit (p0640). - reduce the load. - slow down the ramp up to the setpoint speed.",
"cls": "Application / technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Drive: U/f control, current limiting controller active",
"pg": 703,
"c": "The current limiting controller of the U/f control was activated because the current limit was exceeded.",
"r": "The alarm is automatically withdrawn after one of the following measures: - increase current limit (p0640). - reduce the load. - slow down the ramp up to the setpoint speed.",
"cls": "Application/technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07805",
"cat": "drive",
"type": "alarm",
"codes": [
"A07805",
"A7805",
"07805"
],
"title": "드라이브: 파워유닛 I2t 과부하(경고)",
"en": "Drive: Power unit overload I2t",
"sub": "G120C · S120 · S210",
"meaning": "파워유닛 I2t 과부하 경고 임계(p0294)를 넘었습니다. 폴트(F30005)로 넘어가기 전 단계입니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "없음(자동 소멸)",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "drive",
"slug": "a07805",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 706
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2550
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 610
}
],
"per": {
"s120": {
"t": "Infeed: Power unit overload I2t",
"pg": 2550,
"c": "Alarm threshold for I2t overload (p0294) of the power unit exceeded.",
"r": "- reduce the continuous load. - adapt the load duty cycle.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Drive: Power unit overload I2t",
"pg": 610,
"c": "The alarm threshold for I2t overload (p0294) of the power unit has been exceeded. The response parameterized in p0290 becomes active.",
"r": "- reduce the continuous load. - adapt the load duty cycle. - check the assignment of the rated currents of the motor and Motor Module.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Drive: Power unit overload I2t",
"pg": 706,
"c": "Alarm threshold for I2t overload of the power unit exceeded. The response parameterized in p0290 becomes active. See also: p0290 (Power unit overload response)",
"r": "- reduce the continuous load. - adapt the load duty cycle. - check the assignment of the motor and power unit rated currents.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": [],
"causes": [
"연속 부하 과대",
"부하 듀티 사이클 초과"
],
"steps": [
"연속 부하를 줄입니다.",
"부하 듀티 사이클을 실제 공정에 맞게 조정합니다.",
"r0036 열부하율 추이를 기록합니다."
],
"tia": "Startdrive → r0036, p0294.",
"params": [
"r0036",
"p0294"
],
"detail": 1
},
{
"id": "drive-a07903",
"cat": "drive",
"type": "alarm",
"codes": [
"A07903",
"A7903",
"07903"
],
"title": "드라이브: 모터 속도 편차",
"en": "Drive: Motor speed deviation",
"sub": "G120 · S120",
"meaning": "설정 속도와 실제 속도 편차가 큽니다.",
"cls": "Application/technological function faulted (17)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "a07903",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 886
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2562
}
],
"per": {
"g120": {
"t": "Drive: Motor speed deviation",
"pg": 886,
"c": "The absolute value of the speed difference from the setpoint (p2151) and the speed actual value (r2169) exceeds the tolerance threshold (p2163) longer than tolerated (p2164, p2166). The alarm is only enabled for p2149.0 = 1. Possible causes: - the load torque is greater than the torque setpoint. - when accelerating, the torque/current/power limit is reached. If the limits are not sufficient, then it is possible that the drive has been dimensioned too small. - for closed-loop torque control, the speed setpoint does not track the speed actual value. - for active Vdc controller. For U/f control, the overload condition is detected as the I_max controller is active. See also: p2149 (Monitoring configuration)",
"r": "- increase p2163 and/or p2166. - increase the torque/current/power limits. - for closed-loop torque control: The speed setpoint should track the speed actual value. - deactivate alarm with p2149.0 = 0.",
"cls": "Application/technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "cu240be"
},
"s120": {
"t": "Drive: Motor speed deviation",
"pg": 2562,
"c": "The absolute value of the speed difference from the two setpoints (p2151, p2154) and the speed actual value (r2169) exceeds the tolerance threshold (p2163) longer than tolerated (p2164, p2166). The alarm is only enabled for p2149.0 = 1. Possible causes could be: - the load torque is greater than the torque setpoint. - when accelerating, the torque/current/power limit is reached. If the limits are not sufficient, then it is possible that the drive has been dimensioned too small. - for closed-loop torque control, the speed setpoint does not track the speed actual value. - for active Vdc controller. For U/f control, the overload condition is detected as the Imax controller is active. See also: p2149 (Monitoring configuration)",
"r": "- increase p2163 and/or p2166. - increase the torque/current/power limits. - for closed-loop torque control: The speed setpoint should track the speed actual value. - de-activate alarm with p2149.0 = 0.",
"cls": "Application / technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-a07910",
"cat": "drive",
"type": "alarm",
"codes": [
"A07910",
"A7910",
"07910"
],
"title": "드라이브: 모터 과열(경고)",
"en": "Drive: Motor overtemperature",
"sub": "G120C · S120",
"meaning": "모터 온도가 경고 임계에 도달했습니다.",
"cls": "Motor overload (8)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "a07910",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 710
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2565
}
],
"per": {
"s120": {
"t": "Drive: Motor overtemperature",
"pg": 2565,
"c": "KTY: The motor temperature has exceeded the alarm threshold (p0604, p0616). PTC: The response threshold of 1650 Ohm was exceeded. Alarm value (r2124, interpret decimal): this is the number of the temperature channel leading to the message. See also: p0604, p0612, p0617, p0618, p0619, p0625, p0626, p0627, p0628",
"r": "- check the motor load. - check the motor ambient temperature and cooling. - check PTC or bimetallic NC contact. - check the monitoring limits (p0604, p0605). - activate/check the parameters of the motor temperature model (p0612, p0626 and following). See also: p0612, p0617, p0618, p0619, p0625, p0626, p0627, p0628",
"cls": "Motor overload (8)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Drive: Motor overtemperature",
"pg": 710,
"c": "KTY84/PT1000 or no sensor: The measured motor temperature or the temperature of the motor temperature model 2 has exceeded the alarm threshold (p0604). The response parameterized in p0610 becomes active. PTC or bimetallic NC contact: The response threshold of 1650 Ohm was exceeded or the NC contact opened. Alarm value (r2124, interpret decimal): 11: No output current reduction. 12: Output current reduction active. See also: p0604 (Mot_temp_mod 2/sensor alarm threshold), p0610 (Motor overtemperature response)",
"r": "- check the motor load. - check the motor ambient temperature. - check KTY84/PT1000. - check overtemperatures of the motor temperature model 2 (p0626 ... p0628). See also: p0612 (Mot_temp_mod activation), p0625 (Motor ambient temperature during commissioning), p0626 (Motor overtemperature, stator core), p0627 (Motor overtemperature, stator winding), p0628 (Motor overtemperature rotor)",
"cls": "Motor overload (8)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a07920",
"cat": "drive",
"type": "alarm",
"codes": [
"A07920",
"A7920",
"07920"
],
"title": "드라이브: 토크/속도 낮음(경고)",
"en": "Drive: Torque/speed too low",
"sub": "G120 · S120",
"meaning": "토크·속도가 감시 범위보다 낮습니다.",
"cls": "Application/technological function faulted (17)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "a07920",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 887
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2566
}
],
"per": {
"g120": {
"t": "Drive: Torque/speed too low",
"pg": 887,
"c": "For p2193 = 1: The torque deviates from the torque/speed envelope characteristic (too low). For p2193 = 2: The speed signal from the external encoder (refer to p3230) deviates from the speed (r2169) (too low). See also: p2181 (Load monitoring response)",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application/technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "cu240be"
},
"s120": {
"t": "Drive: Torque/speed too low",
"pg": 2566,
"c": "The torque deviates from the torque/speed envelope characteristic (too low). See also: p2181 (Load monitoring response)",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application / technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-a07921",
"cat": "drive",
"type": "alarm",
"codes": [
"A07921",
"A7921",
"07921"
],
"title": "드라이브: 토크/속도 높음(경고)",
"en": "Drive: Torque/speed too high",
"sub": "G120 · S120",
"meaning": "토크·속도가 감시 범위보다 높습니다.",
"cls": "Application/technological function faulted (17)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "a07921",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 887
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2567
}
],
"per": {
"g120": {
"t": "Drive: Torque/speed too high",
"pg": 887,
"c": "For p2193 = 1: The torque deviates from the torque/speed envelope characteristic (too high). For p2193 = 2: The speed signal from the external encoder (refer to p3230) deviates from the speed (r2169) (too high).",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application/technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "cu240be"
},
"s120": {
"t": "Drive: Torque/speed too high",
"pg": 2567,
"c": "The torque deviates from the torque/speed envelope characteristic (too high).",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application / technological function faulted (17)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-a08526",
"cat": "comm",
"type": "alarm",
"codes": [
"A08526",
"A8526",
"08526"
],
"title": "PROFINET: 사이클릭 연결 없음",
"en": "PROFINET: No cyclic connection",
"sub": "G120C · S120",
"meaning": "상위 제어기와 사이클릭(PROFINET/PROFIBUS) 연결이 없습니다. BF 램프가 점멸할 때 자주 보입니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "NONE",
"ack": "없음(자동 소멸)",
"models": [
"g120c",
"s120"
],
"fam": "comm",
"slug": "a08526",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 721
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2600
}
],
"per": {
"s120": {
"t": "PN/COMM BOARD: No cyclic connection",
"pg": 2600,
"c": "There is no cyclic connection to the control.",
"r": "Establish the cyclic connection and activate the control with cyclic operation. For PROFINET, check the parameters \"Name of Station\" and \"IP of Station\" (r61000, r61001). If a CBE20 is inserted and PROFIBUS is to communicate via PZD Interface 1, then this must be parameterized using the STARTER commissioning tool or directly using p8839.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "PROFINET: No cyclic connection",
"pg": 721,
"c": "There is no connection to a PROFINET controller.",
"r": "Establish the cyclic connection and activate the controller with cyclic operation. Check the parameters \"Name of Station\" and \"IP of Station\" (r61000, r61001).",
"cls": "Communication error to the higher-level control system (9)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": [],
"causes": [
"장치명(Station name) 미할당·오타",
"구성 불일치(GSDML·모듈 구성)",
"IO 컨트롤러 미동작"
],
"steps": [
"TIA에서 장치명과 IP(r61000, r61001)를 확인합니다.",
"IO 컨트롤러가 RUN인지 확인합니다.",
"구성(모듈·GSDML) 일치 여부를 확인합니다.",
"스위치·케이블·포트를 확인합니다."
],
"tia": "TIA 온라인 진단 → PROFINET 진단, Startdrive r61000/r61001.",
"params": [
"r61000",
"r61001"
],
"detail": 1
},
{
"id": "drive-a30016",
"cat": "drive",
"type": "alarm",
"codes": [
"A30016",
"30016"
],
"title": "전력부: 부하 급전 차단",
"en": "Power unit: Load supply switched off",
"sub": "G120C · S120 · S210 · V90",
"meaning": "부하 측 급전이 차단됐습니다.",
"cls": "Network fault (2)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "a30016",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 729
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2619
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 620
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 335
}
],
"per": {
"s120": {
"t": "Power unit: Load supply switched out",
"pg": 2619,
"c": "The DC link voltage is too low. Alarm value (r2124, interpret decimal): DC link voltage at the time of trip [0.1 V].",
"r": "- switch on load supply. - check the line supply if necessary.",
"cls": "Network fault (2)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Power unit: Load supply switched off",
"pg": 620,
"c": "The DC link voltage is too low. Alarm value (r2124, interpret decimal): DC link voltage at the time of the trip [V].",
"r": "- switch on load supply. - check the line supply if necessary. - If necessary, insert the jumper for the internal braking resistor. - For a 3 AC line connection, connect an internal or external braking resistor (X4).",
"cls": "Network fault (2)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"v90": {
"t": "Load supply switched off",
"pg": 335,
"c": "The DC link voltage is too low.",
"r": "• Switch on the load supply. • Check the line supply if necessary.",
"cls": "Network fault (2)",
"rx": "",
"ack": "",
"d": "v90"
},
"g120c": {
"t": "Power unit: Load supply switched off",
"pg": 729,
"c": "The DC link voltage is too low. Alarm value (r2124, interpret decimal): DC link voltage at the time of trip [0.1 V].",
"r": "Under certain circumstances, the AC line supply is not switched on.",
"cls": "Network fault (2)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a30030",
"cat": "drive",
"type": "alarm",
"codes": [
"A30030",
"30030"
],
"title": "전력부: 내부 과열(경고)",
"en": "Power unit: Internal overtemperature alarm",
"sub": "G120C · S120",
"meaning": "파워유닛 내부 온도 경고입니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "a30030",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 734
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2625
}
],
"per": {
"s120": {
"t": "Power unit: Internal overtemperature alarm",
"pg": 2625,
"c": "The temperature inside the drive converter has exceeded the permissible temperature limit. - insufficient cooling, fan failure. - overload. - ambient temperature too high. Alarm value (r2124, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- possibly use an additional fan. - check whether the ambient temperature is in the permissible range. Notice: This fault can only be acknowledged once the permissible temperature limit minus 5 K has been fallen below.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Power unit: Internal overtemperature alarm",
"pg": 734,
"c": "The temperature inside the drive converter has exceeded the permissible temperature limit. - Insufficient cooling, fan failure. - Overload. - Ambient temperature too high. Alarm value (r2124, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- possibly use an additional fan. - Check whether the ambient temperature is in the permissible range. Notice: This fault can only be acknowledged once the permissible temperature limit minus 5 K has been fallen below.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a30031",
"cat": "drive",
"type": "alarm",
"codes": [
"A30031",
"30031"
],
"title": "전력부: U상 하드웨어 전류제한",
"en": "Power unit: Hardware current limiting in phase U",
"sub": "G120C · S120 · S210 · V90",
"meaning": "U상에서 하드웨어 전류 제한이 동작했습니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "a30031",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 734
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2625
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 624
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 335
}
],
"per": {
"s120": {
"t": "Power unit: Hardware current limiting in phase U",
"pg": 2625,
"c": "Hardware current limit for phase U responded. The pulsing in this phase is inhibited for one pulse period. - closed-loop control is incorrectly parameterized. - fault in the motor or in the power cables. - the power cables exceed the maximum permissible length. - motor load too high - power unit defective. Note: Alarm A30031 is always output if, for a Power Module, the hardware current limiting of phase U, V or W responds.",
"r": "- check the motor data and if required, recalculate the control parameters (p0340 = 3). As an alternative, run a motor data identification (p1910 = 1, p1960 = 1). - check the motor circuit configuration (star/delta). - check the motor load. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Power unit: Hardware current limiting in phase U",
"pg": 624,
"c": "Hardware current limit for phase U responded. The pulsing in this phase is inhibited for one pulse period. - closed-loop control is incorrectly parameterized. - fault in the motor or in the power cables. - the power cables exceed the maximum permissible length. - motor load too high - power unit defective. Note: Alarm A30031 is always output if, for a Power Module, the hardware current limiting of phase U, V or W responds.",
"r": "- check the motor data and if required, recalculate the control parameters (p0340 = 3). As an alternative, run a motor data identification (p1910 = 1, p1960 = 1). - check the motor circuit configuration (star/delta). - check the motor load. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"v90": {
"t": "Hardware current limiting in phase U",
"pg": 335,
"c": "Hardware current limit for phase U respond- ed. The pulsing in this phase is inhibited for one pulse period. • Closed-loop control is incorrectly param- eterized. • Fault in the motor or in the power ca- bles. • The power cables exceed the maximum permissible length. • Motor load too high. • Power unit defective. Note: Alarm A30031 is always output if, for a power unit, the hardware current limiting phase U, V or W responds.",
"r": "Check the motor data. As an alternative, run a motor data identification. • Check the motor circuit configuration (star-delta) • Check the motor load. • Check the power cable connections. • Check the power cables for short-circuit or ground fault. • Check the length of the power cables. of 333 Remedy",
"cls": "Power elec- tronics faulted (5)",
"rx": "",
"ack": "",
"d": "v90"
},
"g120c": {
"t": "Power unit: Hardware current limiting in phase U",
"pg": 734,
"c": "Hardware current limit for phase U responded. The pulsing in this phase is inhibited for one pulse period. - closed-loop control is incorrectly parameterized. - fault in the motor or in the power cables. - the power cables exceed the maximum permissible length. - motor load too high - power unit defective. Note: Alarm A30031 is always output if, for a Power Module, the hardware current limiting of phase U, V or W responds.",
"r": "- check the motor data and if required, recalculate the control parameters (p0340 = 3). As an alternative, run a motor data identification (p1910 = 1, p1960 = 1). - check the motor circuit configuration (star/delta). - check the motor load. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a30042",
"cat": "drive",
"type": "alarm",
"codes": [
"A30042",
"30042"
],
"title": "전력부: 팬 최대 운전시간 도달",
"en": "Power unit: Fan has reached the maximum operating hours",
"sub": "G120C · S120 · S210 · V90",
"meaning": "팬 최대 운전시간에 도달했거나 500시간 이내 도달 예정입니다. r0949 비트로 어느 팬인지 알 수 있습니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "없음(자동 소멸)",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "a30042",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 736
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2630
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 626
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 336
}
],
"per": {
"s120": {
"t": "Power unit: Fan has reached the maximum operating hours",
"pg": 2630,
"c": "The maximum operating time of at least one fan will soon be reached, or has already been exceeded. Fault value (r0949, interpret binary): Bit 0: heat sink fan will reach the maximum operating time in 500 hours. Bit 1: heat sink fan has exceeded the maximum operating time. Bit 8: internal device fan will reach the maximum operating time in 500 hours. Bit 9: internal device fan has exceeded the maximum operating time. Note: The maximum operating time of the heat sink fan in the power unit is displayed in p0252. The maximum operating time of the internal device fan in the power unit is internally specified and is fixed.",
"r": "For the fan involved, carry out the following: - replace the fan. - reset the operating hours counter (p0251, p0254). See also: p0251 (Operating hours counter power unit fan), p0252 (Maximum operating time power unit fan), p0254 (Operating hours counter power unit fan inside the converter)",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Power unit: Fan has reached the maximum operating hours",
"pg": 626,
"c": "The maximum operating time of at least one fan will soon be reached, or has already been exceeded. Alarm value (r2124, interpret binary): Bit 0 = 1: The operating hours counter of the heat sink fan will reach the maximum operating time in 500 hours. After 500 hours has elapsed, bit 0 is cleared and bit 2 is set in the alarm value. Bit 1 = 1: The wear counter of the heat sink fan has reached 99 %. The remaining service life is 1%. After this 1% has elapsed, bit 1 is cleared and bit 2 is set in the alarm value. Bit 2 = 1: The operating hours counter of the heat sink fan has exceeded the maximum operating time - and/or the wear counter has exceeded 100%. Bit 8 = 1: The operating hours counter of the fan inside the device will reach the maximum operating time in 500 hours. After 500 hours has elapsed, bit 8 is cleared and bit 10 is set in the alarm value. Bit 10 = 1: The operating hours counter of the fan inside the device has exceeded the maximum operating time.",
"r": "For the fan involved, carry out the following: - replace the fan. - reset the operating hours counter (p0251, p0254). See also: p0251 (Power unit heat sink fan operating hours counter)",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"v90": {
"t": "Power unit: Fan has The reached the maximum op- fan erating hours been Fault Bit operating Bit mum",
"pg": 336,
"c": "maximum operating time of at least one will soon be reached, or has already exceeded. value (r0949, interpret binary): 0: heat sink fan will reach the maximum time in 500 hours. 1: heat sink fan has exceeded the maxi- operating time. maximum operating time of the internal fan in the power unit is internally (40000 hours) and is fixed.",
"r": "For the fan involved, carry out the following: • Replace the fan • Reset the operating hours counter (p0251)",
"cls": "",
"rx": "",
"ack": "",
"d": "v90"
},
"g120c": {
"t": "Power unit: Fan has reached the maximum operating hours",
"pg": 736,
"c": "The maximum operating time of at least one fan will soon be reached, or has already been exceeded. Alarm value (r2124, interpret binary): Bit 0: heat sink fan will reach the maximum operating time in 500 hours. Bit 1: heat sink fan has exceeded the maximum operating time. Bit 8: internal device fan will reach the maximum operating time in 500 hours. Bit 9: internal device fan has exceeded the maximum operating time. Note: The maximum operating time of the heat sink fan in the power unit is displayed in p0252. The maximum operating time of the internal device fan in the power unit is internally specified and is fixed.",
"r": "For the fan involved, carry out the following: - replace the fan. - reset the operating hours counter (p0251, p0254). See also: p0251 (Operating hours counter power unit fan)",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": [],
"causes": [
"팬 수명 도달",
"운전시간 카운터 누적"
],
"steps": [
"r0949 비트로 대상 팬을 확인합니다(bit0/1: 방열판 팬, bit8/9: 내부 팬).",
"해당 팬을 교체합니다.",
"팬 운전시간 카운터를 리셋합니다(p0251, p0254)."
],
"tia": "Startdrive → r0949, p0251, p0252, p0254.",
"params": [
"r0949",
"p0251",
"p0254"
],
"detail": 1
},
{
"id": "drive-a30049",
"cat": "drive",
"type": "alarm",
"codes": [
"A30049",
"30049"
],
"title": "전력부: 내부 팬 고장",
"en": "Power unit: Internal fan faulty",
"sub": "G120C · S120",
"meaning": "내부 팬이 정상 회전하지 않습니다.",
"cls": "Auxiliary unit faulted (20)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "a30049",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 737
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2634
}
],
"per": {
"s120": {
"t": "Power unit: Internal fan faulty",
"pg": 2634,
"c": "The internal fan has failed.",
"r": "Check the internal fan and replace if necessary.",
"cls": "Auxiliary unit faulted (20)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Power unit: Internal fan faulty",
"pg": 737,
"c": "The internal fan has failed.",
"r": "Check the internal fan and replace if necessary.",
"cls": "Auxiliary unit faulted (20)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a30502",
"cat": "drive",
"type": "alarm",
"codes": [
"A30502",
"30502"
],
"title": "전력부: DC링크 과전압(경고)",
"en": "Power unit: DC link overvoltage",
"sub": "G120C · S120 · S210",
"meaning": "DC링크 전압 경고입니다.",
"cls": "DC link overvoltage (4)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "a30502",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 741
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2641
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 630
}
],
"per": {
"s120": {
"t": "Power unit: DC link overvoltage",
"pg": 2641,
"c": "The power unit has detected overvoltage in the DC link on a pulse inhibit. - device connection voltage too high. - line reactor incorrectly dimensioned. Alarm value (r0949, interpret decimal): DC link voltage [1 bit = 100 mV]. See also: r0070",
"r": "- check the device supply voltage (p0210). - check the dimensioning of the line reactor. See also: p0210 (Drive unit line supply voltage)",
"cls": "DC link overvoltage (4)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"s210": {
"t": "Power unit: DC link overvoltage",
"pg": 630,
"c": "The power unit has detected overvoltage in the DC link on a pulse inhibit. - device supply voltage too high. - line reactor incorrectly dimensioned. Alarm value (r0949, interpret decimal): DC link voltage [1 bit = 100 mV]. See also: r0070 (Actual DC link voltage)",
"r": "- check the device supply voltage (p0210). - check the dimensioning of the line reactor. See also: p0210 (Drive unit line supply voltage)",
"cls": "DC link overvoltage (4)",
"rx": "NONE",
"ack": "NONE",
"d": "s210"
},
"g120c": {
"t": "Power unit: DC link overvoltage",
"pg": 741,
"c": "The power unit has detected overvoltage in the DC link on a pulse inhibit. - device connection voltage too high. - line reactor incorrectly dimensioned. Alarm value (r0949, interpret decimal): DC link voltage [1 bit = 100 mV]. See also: r0070 (Actual DC link voltage)",
"r": "- check the device supply voltage (p0210). - check the dimensioning of the line reactor. See also: p0210 (Drive unit line supply voltage)",
"cls": "DC link overvoltage (4)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a30920",
"cat": "drive",
"type": "alarm",
"codes": [
"A30920",
"30920"
],
"title": "온도센서 고장",
"en": "Temperature sensor fault",
"sub": "G120C · S120",
"meaning": "온도센서 값이 유효하지 않습니다.",
"cls": "Power electronics faulted (5)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "a30920",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 748
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2688
}
],
"per": {
"s120": {
"t": "Power unit: Temperature sensor fault",
"pg": 2688,
"c": "When evaluating the temperature sensor, an error occurred. Alarm value (r2124, interpret decimal): 1: Wire breakage or sensor not connected (KTY: R > 1630 Ohm, PT100: R > 375 Ohm). 2: Measured resistance too low (PTC: R < 20 Ohm, KTY: R < 50 Ohm, PT100: R < 30 Ohm). Note: A temperature sensor is connected to the following terminals: - \"Booksize\" format: X21.1/.2 or X22.1/.2 - \"Chassis\" format: X41.4/.3 Information on temperature sensors is provided in the following literature for example: SINAMICS S120 Function Manual Drive Functions",
"r": "- make sure that the sensor is connected correctly. - replace the sensor.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "s120"
},
"g120c": {
"t": "Temperature sensor fault",
"pg": 748,
"c": "When evaluating the temperature sensor, an error occurred. Alarm value (r2124, interpret decimal): 1: Wire breakage or sensor not connected. KTY: R > 2120 Ohm, PT1000: R > 2120 Ohm 2: Measured resistance too low. PTC: R < 20 Ohm, KTY: R < 50 Ohm, PT1000: R < 603 Ohm",
"r": "- make sure that the sensor is connected correctly. - replace the sensor.",
"cls": "Power electronics faulted (5)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a50001",
"cat": "drive",
"type": "alarm",
"codes": [
"A50001",
"50001"
],
"title": "PROFINET 구성 오류",
"en": "PROFINET configuration error",
"sub": "G120C",
"meaning": "PROFINET 구성이 맞지 않습니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c"
],
"fam": "encoder",
"slug": "a50001",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 749
}
],
"per": {
"g120c": {
"t": "PROFINET configuration error",
"pg": 749,
"c": "A PROFINET controller attempts to establish a connection using an incorrect configuring telegram. The \"Shared Device\" function has been activated (p8929 = 2). Alarm value (r2124, interpret decimal): 10: A/F-CPU configures mixed PZD/PROFIsafe telegram. 13: F-CPU and PROFIsafe is not activated (p9601.3). 15: PROFIsafe telegram of the F-CPU does not match the setting in p9501.30. See also: p9601 (SI enable functions integrated in the drive (processor 1))",
"r": "Check the configuration of the PROFINET controllers as well as the p8929 setting.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a50020",
"cat": "drive",
"type": "alarm",
"codes": [
"A50020",
"50020"
],
"title": "PROFINET: 두 번째 컨트롤러 없음",
"en": "PROFINET: Second controller missing",
"sub": "G120C",
"meaning": "두 번째 IO 컨트롤러가 없습니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "NONE",
"ack": "NONE",
"models": [
"g120c"
],
"fam": "encoder",
"slug": "a50020",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 750
}
],
"per": {
"g120c": {
"t": "PROFINET: Second controller missing",
"pg": 750,
"c": "The PROFINET function \"Shared Device\" has been activated (p8929 = 2). However, only the connection to a PROFINET controller is present.",
"r": "Check the configuration of the PROFINET controllers as well as the p8929 setting.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "NONE",
"ack": "NONE",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-a501",
"cat": "drive",
"type": "alarm",
"codes": [
"A501"
],
"title": "V20: 전류 제한",
"en": "Current limit",
"sub": "V20",
"meaning": "F1과 같은 원인(용량 불일치·케이블 과장·지락)을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a501",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Current limit",
"pg": 38,
"c": "",
"r": "If it is one of the following causes, see F1: • Motor power does not correspond to the converter power • Motor leads are too long • Earth faults If small motors (120 W) under FCC and light load cause a high current, use V/f operation for very small motors.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a502",
"cat": "drive",
"type": "alarm",
"codes": [
"A502"
],
"title": "V20: 과전압 한계",
"en": "Overvoltage limit",
"sub": "V20",
"meaning": "경고가 계속되면 입력 전압을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a502",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Overvoltage limit",
"pg": 38,
"c": "",
"r": "If this warning is displayed permanently, check converter input voltage.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a503",
"cat": "drive",
"type": "alarm",
"codes": [
"A503"
],
"title": "V20: 저전압 한계",
"en": "Undervoltage limit",
"sub": "V20",
"meaning": "입력 전원을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a503",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Undervoltage limit",
"pg": 38,
"c": "",
"r": "Check main supply voltage.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a504",
"cat": "drive",
"type": "alarm",
"codes": [
"A504"
],
"title": "V20: 컨버터 과열 경고",
"en": "Converter overtemperature",
"sub": "V20",
"meaning": "주변온도·부하·팬을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a504",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Converter overtemperature",
"pg": 38,
"c": "",
"r": "Check the following: • Surrounding temperature must lie within specified limits • Load conditions and load steps must be appropriate • Fan must turn when converter is running",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a505",
"cat": "drive",
"type": "alarm",
"codes": [
"A505"
],
"title": "V20: 컨버터 I2t 경고",
"en": "Converter I2t",
"sub": "V20",
"meaning": "부하 사이클이 허용 범위인지 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a505",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Converter I2t",
"pg": 38,
"c": "",
"r": "Check that load cycle lies within specified limits.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a506",
"cat": "drive",
"type": "alarm",
"codes": [
"A506"
],
"title": "V20: IGBT 온도 상승 경고",
"en": "IGBT junction temperature rise",
"sub": "V20",
"meaning": "부하 스텝·충격 부하를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a506",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "IGBT junction temperature rise",
"pg": 38,
"c": "",
"r": "Check that load steps and shock loads lie within specified limits.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a507",
"cat": "drive",
"type": "alarm",
"codes": [
"A507"
],
"title": "V20: 온도센서 신호 소실",
"en": "Converter temperature signal lost",
"sub": "V20",
"meaning": "기술지원 또는 교체 대상입니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a507",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Converter temperature signal lost",
"pg": 38,
"c": "",
"r": "Contact service department or change converter.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a511",
"cat": "drive",
"type": "alarm",
"codes": [
"A511"
],
"title": "V20: 모터 과열(I2t) 경고",
"en": "Motor overtemperature I2t",
"sub": "V20",
"meaning": "모터 온도 경고 임계와 정격 데이터를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a511",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Motor overtemperature I2t",
"pg": 38,
"c": "",
"r": "Independently of the kind of temperature determination check: • P0604 motor temperature warning threshold • P0625 motor surrounding temperature • Check if name plate data is correct. If not, perform quick commissioning. Accurate equivalent circuit data can be found by performing motor identification (P1900 = 2). • Check if motor weight (P0344) is reasonable. Change if necessary. • With P0626, P0627, and P0628 the standard overtemperature can be changed, If the motor is not a SIEMENS standard motor.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a523",
"cat": "drive",
"type": "alarm",
"codes": [
"A523"
],
"title": "V20: 출력 전류 리플 경고",
"en": "Output current ripple too high",
"sub": "V20",
"meaning": "출력 배선과 모터 진동을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a523",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Output current ripple too high",
"pg": 38,
"c": "",
"r": "• Check the output wiring. • Check the mechanical vibration of the motor.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a535",
"cat": "drive",
"type": "alarm",
"codes": [
"A535"
],
"title": "V20: 제동저항 과부하",
"en": "Braking resistor overload",
"sub": "V20",
"meaning": "제동 에너지를 줄이거나 용량이 큰 저항을 사용합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a535",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Braking resistor overload",
"pg": 38,
"c": "",
"r": "Reduce the braking energy. Use a braking resistor with a higher rating.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a541",
"cat": "drive",
"type": "alarm",
"codes": [
"A541"
],
"title": "V20: 모터 데이터 식별 중",
"en": "Motor data identification active",
"sub": "V20",
"meaning": "식별이 끝날 때까지 기다립니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a541",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Motor data identification active",
"pg": 38,
"c": "",
"r": "Complete the motor data identification.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a600",
"cat": "drive",
"type": "alarm",
"codes": [
"A600"
],
"title": "V20: RTOS 오버런 경고",
"en": "RTOS overrun warning",
"sub": "V20",
"meaning": "기술지원에 문의합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a600",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "RTOS overrun warning",
"pg": 38,
"c": "",
"r": "Contact service department.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a910",
"cat": "drive",
"type": "alarm",
"codes": [
"A910"
],
"title": "V20: Vdc_max 제어 비활성",
"en": "Vdc_max controller de-activated",
"sub": "V20",
"meaning": "입력 전압 범위와 부하를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a910",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Vdc_max controller de-activated",
"pg": 38,
"c": "",
"r": "Check the following: • Input voltage must lie within range. • Load must be match. • In certain cases apply braking resistor.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a911",
"cat": "drive",
"type": "alarm",
"codes": [
"A911"
],
"title": "V20: Vdc_max 제어 동작",
"en": "Vdc_max controller active",
"sub": "V20",
"meaning": "감속 램프를 늘리거나 제동저항을 적용합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a911",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Vdc_max controller active",
"pg": 38,
"c": "",
"r": "Check the following: • Supply voltage must lie within limits indicated on rating plate. • Ramp-down time (P1121) must match inertia of load. Note: Higher inertia requires longer ramp times; otherwise, apply braking resistor.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a912",
"cat": "drive",
"type": "alarm",
"codes": [
"A912"
],
"title": "V20: Vdc_min 제어 동작",
"en": "Vdc_min controller active",
"sub": "V20",
"meaning": "입력 전압과 가속 램프·충격 부하를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a912",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Vdc_min controller active",
"pg": 38,
"c": "",
"r": "• Check converter input voltage. • If Vdc_min controller activates during ramp-up, increase the ramp- up time (P1120). • Check shock load (see F3).",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a921",
"cat": "drive",
"type": "alarm",
"codes": [
"A921"
],
"title": "V20: 아날로그 출력 설정 오류",
"en": "Analog output parameters not set",
"sub": "V20",
"meaning": "P0777·P0779 설정이 서로 다른지 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a921",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 38
}
],
"per": {
"v20": {
"t": "Analog output parameters not set",
"pg": 38,
"c": "",
"r": "Check the following: • Parameter settings for output identical • Parameter settings for input identical • Parameter settings for output do not correspond to analog output type Set P0777 and P0779 to different values.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a923",
"cat": "drive",
"type": "alarm",
"codes": [
"A923"
],
"title": "V20: JOG 좌/우 동시 요청",
"en": "Both JOG left and JOG right are",
"sub": "V20",
"meaning": "두 방향 JOG를 동시에 주지 않습니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a923",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 39
}
],
"per": {
"v20": {
"t": "Both JOG left and JOG right are",
"pg": 39,
"c": "",
"r": "Do not press JOG right and left simultaneously.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a930",
"cat": "drive",
"type": "alarm",
"codes": [
"A930"
],
"title": "V20: 캐비테이션 보호 경고",
"en": "Cavitation protection warn",
"sub": "V20",
"meaning": "F410 설명을 참고합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a930",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 39
}
],
"per": {
"v20": {
"t": "Cavitation protection warn",
"pg": 39,
"c": "",
"r": "See F410.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a936",
"cat": "drive",
"type": "alarm",
"codes": [
"A936"
],
"title": "V20: PID 오토튜닝 동작",
"en": "PID autotuning active",
"sub": "V20",
"meaning": "오토튜닝이 끝나면 사라집니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a936",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 39
}
],
"per": {
"v20": {
"t": "PID autotuning active",
"pg": 39,
"c": "",
"r": "Warning disappears when PID autotuning has finished.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-a952",
"cat": "drive",
"type": "alarm",
"codes": [
"A952"
],
"title": "V20: 부하 감시 경고",
"en": "Load monitoring warning",
"sub": "V20",
"meaning": "F452 설명을 참고합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "a952",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.2 Alarm list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 39
}
],
"per": {
"v20": {
"t": "Load monitoring warning",
"pg": 39,
"c": "",
"r": "See F452. 37",
"cls": "",
"rx": "",
"ack": "",
"d": "v20a"
}
},
"kw": []
},
{
"id": "drive-f01000",
"cat": "drive",
"type": "fault",
"codes": [
"F01000",
"F1000",
"01000"
],
"title": "CU: 내부 소프트웨어 오류",
"en": "Internal software error",
"sub": "G120C · S210",
"meaning": "컨트롤유닛 내부 소프트웨어 오류입니다. 전원 재투입 후 반복되면 펌웨어·기술지원을 확인합니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01000",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 657
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 542
}
],
"per": {
"s210": {
"t": "Internal software error",
"pg": 542,
"c": "An internal software error has occurred. Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- evaluate fault buffer (r0945). - carry out a POWER ON (switch-off/switch-on) for all components. - if required, check the data on the non-volatile memory (e.g. memory card). - upgrade firmware to later version. - contact Technical Support. - replace the Control Unit.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "Internal software error",
"pg": 657,
"c": "An internal software error has occurred. Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- Evaluate fault buffer (r0945). - Carry out a POWER ON (switch-off/switch-on) for all components. - If required, check the data on the non-volatile memory (e.g. memory card). - Upgrade firmware to later version. - Contact Technical Support. - Replace the Control Unit.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01001",
"cat": "drive",
"type": "fault",
"codes": [
"F01001",
"F1001",
"01001"
],
"title": "CU: 부동소수점 예외",
"en": "FloatingPoint exception",
"sub": "G120C · S210",
"meaning": "부동소수점 연산 예외가 발생했습니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01001",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 657
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 542
}
],
"per": {
"s210": {
"t": "FloatingPoint exception",
"pg": 542,
"c": "An exception occurred for an operation with the FloatingPoint data type. The error can be caused by the basic system or a technology function. Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- carry out a POWER ON (switch-off/switch-on). - upgrade firmware to later version. - contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "FloatingPoint exception",
"pg": 657,
"c": "An exception occurred for an operation with the FloatingPoint data type. The error may be caused by the basic system or an OA application (e.g. FBLOCKS, DCC). Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting. Note: Refer to r9999 for further information about this fault. r9999[0]: Fault number. r9999[1]: Program counter at the time when the exception occurred. r9999[2]: Cause of the FloatingPoint exception. Bit 0 = 1: Operation invalid Bit 1 = 1: Division by zero Bit 2 = 1: Overflow Bit 3 = 1: Underflow Bit 4 = 1: Inaccurate result",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - Check configuration and signals of the blocks in FBLOCKS. - Check configuration and signals of DCC charts. - Upgrade firmware to later version. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01002",
"cat": "drive",
"type": "fault",
"codes": [
"F01002",
"F1002",
"01002"
],
"title": "CU: 내부 소프트웨어 오류",
"en": "Internal software error",
"sub": "G120C · S210",
"meaning": "내부 소프트웨어 오류입니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01002",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 657
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 542
}
],
"per": {
"s210": {
"t": "Internal software error",
"pg": 542,
"c": "An internal software error has occurred. Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- carry out a POWER ON (switch-off/switch-on) for all components. - upgrade firmware to later version. - contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Internal software error",
"pg": 657,
"c": "An internal software error has occurred. Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - Upgrade firmware to later version. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01003",
"cat": "drive",
"type": "fault",
"codes": [
"F01003",
"F1003",
"01003"
],
"title": "CU: 메모리 접근 지연",
"en": "Acknowledgment delay when accessing the memory",
"sub": "G120C · S210",
"meaning": "응답이 없는 메모리 영역에 접근했습니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01003",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 658
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 542
}
],
"per": {
"s210": {
"t": "Acknowledgment delay when accessing the memory",
"pg": 542,
"c": "A memory area was accessed that does not return a \"READY\". Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting. Faults and alarms 17.2 List of faults and alarms",
"r": "- carry out a POWER ON (switch-off/switch-on) for all components. - contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Acknowledgment delay when accessing the memory",
"pg": 658,
"c": "A memory area was accessed that does not return a \"READY\". Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01005",
"cat": "drive",
"type": "fault",
"codes": [
"F01005",
"F1005",
"01005"
],
"title": "CU: 파일 업로드/다운로드 오류",
"en": "File upload/download error",
"sub": "G120C · S210",
"meaning": "EEPROM 데이터 업·다운로드가 실패했습니다.",
"cls": "Hardware/software error (1)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01005",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 658
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 543
}
],
"per": {
"s210": {
"t": "Firmware download for DRIVE-CLiQ component unsuccessful",
"pg": 543,
"c": "It was not possible to download the firmware to a DRIVE-CLiQ component. Fault value (r0949, interpret hexadecimal): yyxxxx hex: yy = component number, xxxx = fault cause xxxx = 000B hex = 11 dec: DRIVE-CLiQ component has detected a checksum error. xxxx = 000F hex = 15 dec: The selected DRIVE-CLiQ component did not accept the contents of the firmware file. xxxx = 0012 hex = 18 dec: Firmware version is too old and is not accepted by the component. xxxx = 0013 hex = 19 dec: Firmware version is not suitable for the hardware release of the component. xxxx = 0065 hex = 101 dec: After several communication attempts, no response from the DRIVE-CLiQ component. xxxx = 008B hex = 139 dec: Initially, a new boot loader is loaded (must be repeated after POWER ON). xxxx = 008C hex = 140 dec: Firmware file for the DRIVE-CLiQ component not available on the memory card. xxxx = 008D hex = 141 dec: An inconsistent length of the firmware file was signaled. The firmware download may have been caused by a loss of connection to the firmware file. This can occur during a project download/reset in the case of a SINAMICS Integrated Control Unit, for example. xxxx = 008F hex = 143 dec: Component has not chang",
"r": "- check the selected component number (p7828). - check the DRIVE-CLiQ wiring. - save suitable firmware file for download in the directory \"/siemens/sinamics/code/sac/\". - use a component with a suitable hardware version - after POWER ON has been carried out again for the DRIVE-CLiQ component, download firmware again. Depending on p7826, the firmware will be automatically downloaded.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "File upload/download error",
"pg": 658,
"c": "The upload or download of EEPROM data was unsuccessful. Fault value (r0949, interpret hexadecimal): yyxxxx hex: yy = component number, xxxx = fault cause xxxx = 000B hex = 11 dec: Power unit component has detected a checksum error. xxxx = 000F hex = 15 dec: The selected power unit will not accept the content of the EEPROM file. xxxx = 0011 hex = 17 dec: Power unit component has detected an internal access error. xxxx = 0012 hex = 18 dec: After several communication attempts, no response from the power unit component. xxxx = 008B hex = 140 dec: EEPROM file for the power unit component not available on the memory card. xxxx = 008D hex = 141 dec: An inconsistent length of the firmware file was signaled. It is possible that the download/upload has been interrupted. xxxx = 0090 hex = 144 dec: When checking the file that was loaded, the component detected a fault (checksum). It is possible that the file on the memory card is defective. xxxx = 0092 hex = 146 dec: This SW or HW does not support the selected function. xxxx = 009C hex = 156 dec: Component with the specified component number is not available (p7828). xxxx = Additional values: Only for internal Siemens troubleshooting.",
"r": "Save a suitable firmware file or EEPROM file for upload or download in folder \"/ee_sac/\" on the memory card.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01010",
"cat": "drive",
"type": "fault",
"codes": [
"F01010",
"F1010",
"01010"
],
"title": "드라이브 타입 미확인",
"en": "Drive type unknown",
"sub": "G120C",
"meaning": "드라이브 형식을 알 수 없습니다. 구성과 실제 하드웨어를 대조합니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c"
],
"fam": "cu",
"slug": "f01010",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 659
}
],
"per": {
"g120c": {
"t": "Drive type unknown",
"pg": 659,
"c": "An unknown drive type was found.",
"r": "- Replace Power Module. - Carry out a POWER ON (switch-off/switch-on). - Upgrade firmware to later version. - Contact Technical Support.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01015",
"cat": "drive",
"type": "fault",
"codes": [
"F01015",
"F1015",
"01015"
],
"title": "CU: 내부 소프트웨어 오류",
"en": "Internal software error",
"sub": "G120C · S210",
"meaning": "내부 소프트웨어 오류입니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01015",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 659
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 545
}
],
"per": {
"s210": {
"t": "Internal software error",
"pg": 545,
"c": "An internal software error has occurred. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- carry out a POWER ON (switch-off/switch-on) for all components. - upgrade firmware to later version. - contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "Internal software error",
"pg": 659,
"c": "An internal software error has occurred. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - Upgrade firmware to later version. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01018",
"cat": "drive",
"type": "fault",
"codes": [
"F01018",
"F1018",
"01018"
],
"title": "CU: 부팅 중단 반복",
"en": "Booting has been interrupted several times",
"sub": "G120C · S210",
"meaning": "모듈 부팅이 여러 번 중단되어 공장 설정으로 부팅했습니다. 전원 순단, CPU 정지, 잘못된 파라미터가 원인입니다.",
"cls": "Hardware/software error (1)",
"react": "NONE",
"ack": "POWER ON",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01018",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 660
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 546
}
],
"per": {
"s210": {
"t": "Booting has been interrupted several times",
"pg": 546,
"c": "Module booting was interrupted several times. As a consequence, the module boots with the factory setting. Possible reasons for booting being interrupted: - power supply interrupted. - CPU crashed. - parameterization invalid.",
"r": "- carry out a POWER ON (switch-off/switch-on). After switching on, the module reboots from the valid parameterization (if available). - restore the valid parameterization. Examples: a) Carry out a first commissioning, save, carry out a POWER ON (switch-off/switch-on). b) Load another valid parameter backup (e.g. from the memory card), save, carry out a POWER ON (switch-off/switch-on). Note: If the fault situation is repeated, then this fault is again output after several interrupted boots.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "Booting has been interrupted several times",
"pg": 660,
"c": "Module booting was interrupted several times. As a consequence, the module boots with the factory setting. Possible reasons for booting being interrupted: - Power supply interrupted. - CPU crashed. - Parameterization invalid.",
"r": "- Carry out a POWER ON (switch-off/switch-on). After switching on, the module reboots from the valid parameterization (if available). - Restore the valid parameterization. Examples: a) Carry out a first commissioning, save, carry out a POWER ON (switch-off/switch-on). b) Load another valid parameter backup (e.g. from the memory card), save, carry out a POWER ON (switch- off/switch-on). Note: If the fault situation is repeated, then this fault is again output after several interrupted boots.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": [],
"causes": [
"전원 공급 순단",
"CPU 정지(크래시)",
"유효하지 않은 파라미터"
],
"steps": [
"POWER ON을 수행합니다. 유효한 파라미터가 있으면 그 값으로 재부팅됩니다.",
"파라미터가 없으면 초기 커미셔닝 후 저장하고 POWER ON을 수행합니다.",
"메모리카드 등 유효한 백업이 있으면 복원 후 저장·POWER ON합니다."
],
"tia": "Startdrive → 파라미터 백업/복원.",
"params": [],
"detail": 1
},
{
"id": "drive-f01023",
"cat": "drive",
"type": "fault",
"codes": [
"F01023",
"F1023",
"01023"
],
"title": "CU: 소프트웨어 타임아웃(내부)",
"en": "Software timeout (internal)",
"sub": "G120C · S210",
"meaning": "내부 처리 시간이 초과됐습니다.",
"cls": "Hardware/software error (1)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01023",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 661
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 546
}
],
"per": {
"s210": {
"t": "Software timeout (internal)",
"pg": 546,
"c": "An internal software timeout has occurred. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- carry out a POWER ON (switch-off/switch-on) for all components. - upgrade firmware to later version. - contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Software timeout (internal)",
"pg": 661,
"c": "An internal software timeout has occurred. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - Upgrade firmware to later version. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01030",
"cat": "drive",
"type": "fault",
"codes": [
"F01030",
"F1030",
"01030"
],
"title": "CU: 마스터 제어 라이프비트 오류",
"en": "Sign-of-life failure for master control",
"sub": "G120C · S210",
"meaning": "상위 제어기 라이프비트가 끊겼습니다. 통신 상태를 확인합니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01030",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 661
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 547
}
],
"per": {
"s210": {
"t": "Sign-of-life failure for master control",
"pg": 547,
"c": "For active PC master control, no sign-of-life was received within the monitoring time. The master control was returned to the active BICO interconnection.",
"r": "Set the monitoring time higher at the PC or, if required, completely disable the monitoring function. The monitoring time is set as follows using the commissioning tool: <Drive> -> Commissioning -> Control panel -> Button \"Fetch master control\" -> A window is displayed to set the monitoring time in milliseconds. Notice: The monitoring time should be set as short as possible. A long monitoring time means a late response when the communication fails!",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF3",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Sign-of-life failure for master control",
"pg": 661,
"c": "For active PC master control, no sign-of-life was received within the monitoring time. The master control was returned to the active BICO interconnection.",
"r": "Set the monitoring time higher at the PC or, if required, completely disable the monitoring function. For the commissioning software, the monitoring time is set as follows: <Drive> -> Commissioning -> Control panel -> Button \"Fetch master control\" -> A window is displayed to set the monitoring time in milliseconds. Notice: The monitoring time should be set as short as possible. A long monitoring time means a late response when the communication fails!",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01033",
"cat": "drive",
"type": "fault",
"codes": [
"F01033",
"F1033",
"01033"
],
"title": "단위 전환: 기준 파라미터 값 오류",
"en": "Units changeover: Reference parameter value invalid",
"sub": "G120C · S210",
"meaning": "단위 전환 후 기준값이 유효하지 않습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01033",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 661
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 547
}
],
"per": {
"s210": {
"t": "Units changeover: Reference parameter value invalid",
"pg": 547,
"c": "When changing over the units to the referred representation type, it is not permissible for any of the required reference parameters to be equal to 0.0 Fault value (r0949, parameter): Reference parameter whose value is 0.0.",
"r": "Set the value of the reference parameter to a number different than 0.0. See also: r0304 (Rated motor voltage), r0305 (Rated motor current), p2000 (Reference speed), p2003 (Reference torque)",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Units changeover: Reference parameter value invalid",
"pg": 661,
"c": "When changing over the units to the referred representation type, it is not permissible for any of the required reference parameters to be equal to 0.0 Fault value (r0949, parameter): Reference parameter whose value is 0.0. See also: p0505 (Selecting the system of units), p0595 (Technological unit selection)",
"r": "Set the value of the reference parameter to a number different than 0.0. See also: p0304, p0305, p0310, p0596, p2000, p2001, p2002, p2003, r2004",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01036",
"cat": "drive",
"type": "fault",
"codes": [
"F01036",
"F1036",
"01036"
],
"title": "ACX: 파라미터 백업 파일 없음",
"en": "ACX: Parameter back-up file missing",
"sub": "G120C · S210",
"meaning": "파라미터 백업 파일을 찾을 수 없습니다.",
"cls": "Hardware/software error (1)",
"react": "NONE (OFF1, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01036",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 662
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 548
}
],
"per": {
"s210": {
"t": "ACX: Parameter back-up file missing",
"pg": 548,
"c": "When downloading the device parameterization, a parameter back-up file PSxxxyyy.ACX associated with a drive object cannot be found. Fault value (r0949, interpret hexadecimal): Byte 1: yyy in the file name PSxxxyyy.ACX yyy = 000 --> consistency back-up file yyy = 001 ... 062 --> drive object number yyy = 099 --> PROFIBUS parameter back-up file Byte 2, 3, 4: Only for internal Siemens troubleshooting.",
"r": "If you have saved your project data using the commissioning tool, carry-out a new download for your project. Save using the function \"Copy RAM to ROM\" or with p0977 = 1. This means that the parameter files are again completely written into the non-volatile memory. Note: If the project data have not been backed up, then a new first commissioning is required.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "ACX: Parameter back-up file missing",
"pg": 662,
"c": "When downloading the device parameterization, a parameter back-up file PSxxxyyy.ACX associated with a drive object cannot be found. Fault value (r0949, interpret hexadecimal): Byte 1: yyy in the file name PSxxxyyy.ACX yyy = 000 --> consistency back-up file yyy = 001 ... 062 --> drive object number yyy = 099 --> PROFIBUS parameter back-up file Byte 2, 3, 4: Only for internal Siemens troubleshooting.",
"r": "If you have saved the project data using the commissioning software, carry out a new download for your project. Save using the function \"Copy RAM to ROM\" or with p0971 = 1. This means that the parameter files are again completely written into the non-volatile memory. Note: If the project data have not been backed up, then a new first commissioning is required.",
"cls": "Hardware/software error (1)",
"rx": "NONE (OFF1, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01040",
"cat": "drive",
"type": "fault",
"codes": [
"F01040",
"F1040",
"01040"
],
"title": "파라미터 저장 후 POWER ON 필요",
"en": "Save parameter settings and carry out a POWER ON",
"sub": "G120C · S210",
"meaning": "설정을 저장하고 전원을 다시 투입해야 합니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01040",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 664
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 549
}
],
"per": {
"s210": {
"t": "Save parameter settings and carry out a POWER ON",
"pg": 549,
"c": "A parameter was changed, which means that it is necessary to save the parameters and reboot.",
"r": "- save parameters (p0977). - carry out a POWER ON (switch-off/switch-on). Then: ‑ upload the data to the converter (commissioning tool).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "Save parameter settings and carry out a POWER ON",
"pg": 664,
"c": "A parameter has been changed that requires the parameters to be backed up and the Control Unit to be switched OFF and ON again.",
"r": "- Save parameters (p0971). - Carry out a POWER ON (switch-off/switch-on) for the Control Unit.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01042",
"cat": "drive",
"type": "fault",
"codes": [
"F01042",
"F1042",
"01042"
],
"title": "프로젝트 다운로드 중 파라미터 오류",
"en": "Parameter error during project download",
"sub": "G120C · S210",
"meaning": "다운로드된 파라미터에 오류가 있습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01042",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 664
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 550
}
],
"per": {
"s210": {
"t": "Parameter error during project download",
"pg": 550,
"c": "An error was detected when downloading a project using the commissioning software (e.g. incorrect parameter value). It is possible that the parameter limits are dependent on other parameters. The detailed cause of the fault can be determined using the fault value. Fault value (r0949, interpret hexadecimal): ccbbaaaa hex aaaa = Parameter bb = Index cc = fault cause 0: Parameter number illegal. 1: Parameter value cannot be changed. 2: Lower or upper value limit exceeded. 3: Sub-index incorrect. 4: No array, no sub-index. 5: Data type incorrect. 6: Setting not permitted (only resetting). 7: Descriptive element cannot be changed. 9: Descriptive data not available. 11: No master control. 15: No text array available. 17: Task cannot be executed due to operating state. 20: Illegal value. 21: Response too long. 22: Parameter address illegal. 23: Format illegal. 24: Number of values not consistent. 25: Drive object does not exist. 101: Presently deactivated. 104: Illegal value. 107: Write access not permitted when controller enabled. 108: Unit unknown. 109: Write access only in the commissioning state, encoder (p0010 = 4). 110: Write access only in the commissioning state, motor (p0010 = 3)",
"r": "- correct the parameterization in the commissioning tool and download the project again. - enter the correct value in the specified parameter. - identify the parameter that restricts the limits of the specified parameter.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Parameter error during project download",
"pg": 664,
"c": "An error was detected when downloading a project using the commissioning software (e.g. incorrect parameter value). For the specified parameter, it was detected that dynamic limits were exceeded that may possibly depend on other parameters. Fault value (r0949, interpret hexadecimal): ccbbaaaa hex aaaa = Parameter bb = Index cc = Fault cause 0: Parameter number illegal. 1: Parameter value cannot be changed. 2: Lower or upper value limit exceeded. 3: Sub-index incorrect. 4: No array, no sub-index. 5: Data type incorrect. 6: Setting not permitted (only resetting). 7: Descriptive element cannot be changed. 9: Descriptive data not available. 11: No master control. 15: No text array available. 17: Task cannot be executed due to operating state. 20: Illegal value. 21: Response too long. 22: Parameter address illegal. 23: Format illegal. 24: Number of values not consistent. 108: Unit unknown. Additional values: Only for internal Siemens troubleshooting.",
"r": "- Enter the correct value in the specified parameter. - Identify the parameter that restricts the limits of the specified parameter.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01044",
"cat": "drive",
"type": "fault",
"codes": [
"F01044",
"F1044",
"01044"
],
"title": "CU: 설명 데이터 오류",
"en": "CU: Descriptive data error",
"sub": "G120C · S210",
"meaning": "설명(Descriptive) 데이터에 오류가 있습니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s210"
],
"fam": "cu",
"slug": "f01044",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 666
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 553
}
],
"per": {
"s210": {
"t": "CU: Descriptive data error",
"pg": 553,
"c": "An error was detected when loading the descriptive data saved in the non-volatile memory.",
"r": "Replace the memory card or Control Unit.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "CU: Descriptive data error",
"pg": 666,
"c": "An error was detected when loading the descriptive data saved in the non-volatile memory.",
"r": "Replace the memory card or Control Unit.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01054",
"cat": "drive",
"type": "fault",
"codes": [
"F01054",
"F1054",
"01054"
],
"title": "CU: 시스템 한계 초과",
"en": "CU: System limit exceeded",
"sub": "G120C",
"meaning": "시스템 자원 한계를 넘었습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c"
],
"fam": "cu",
"slug": "f01054",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 666
}
],
"per": {
"g120c": {
"t": "CU: System limit exceeded",
"pg": 666,
"c": "At least one system overload has been identified. Fault value (r0949, interpret decimal): 1: Computing time load too high (r9976[1]). 5: Peak load too high (r9976[5]). Note: As long as this fault is present, it is not possible to save the parameters (p0971). See also: r9976 (System utilization)",
"r": "For fault value = 1, 5: - Reduce the computing time load of the drive unit (r9976[1] and r9976[5]) to under 100 %. - Check the sampling times and adjust if necessary (p0115, p0799, p4099). - Deactivate function modules. - Deactivate drive objects. - Remove drive objects from the target topology. - Note the DRIVE-CLiQ topology rules and if required, change the DRIVE-CLiQ topology. When using the Drive Control Chart (DCC) or free function blocks (FBLOCKS), the following applies: - The computing time load of the individual runtime groups on a drive object can be read out in r21005 (DCC) or r20005 (FBLOCKS). - If necessary, the assignment of the runtime group (p21000, p20000) can be changed in order to increase the sampling time (r21001, r20001). - If necessary, reduce the number of cyclically calculated blocks (DCC) and/or function blocks (FBLOCKS).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01068",
"cat": "drive",
"type": "fault",
"codes": [
"F01068",
"F1068",
"01068"
],
"title": "CU: 데이터 메모리 고갈",
"en": "CU: Data memory memory overflow",
"sub": "G120C",
"meaning": "데이터 메모리가 부족합니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c"
],
"fam": "cu",
"slug": "f01068",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 667
}
],
"per": {
"g120c": {
"t": "CU: Data memory memory overflow",
"pg": 667,
"c": "The utilization for a data memory area is too large. Fault value (r0949, interpret binary): Bit 0 = 1: High-speed data memory 1 overloaded Bit 1 = 1: High-speed data memory 2 overloaded Bit 2 = 1: High-speed data memory 3 overloaded Bit 3 = 1: High-speed data memory 4 overloaded",
"r": "- Deactivate the function module. - Deactivate drive object. - Remove the drive object from the target topology.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01105",
"cat": "drive",
"type": "fault",
"codes": [
"F01105",
"F1105",
"01105"
],
"title": "CU: 메모리 부족",
"en": "CU: Insufficient memory",
"sub": "G120C · S120",
"meaning": "메모리가 부족합니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF1",
"ack": "POWER ON",
"models": [
"g120c",
"s120"
],
"fam": "cu",
"slug": "f01105",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 669
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2302
}
],
"per": {
"s120": {
"t": "CU: Insufficient memory",
"pg": 2302,
"c": "Too many functions have been configured on this Control Unit (e.g. too many drives, function modules, data sets, OA applications, blocks, etc). Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- change the configuration on this Control Unit (e.g. fewer drives, function modules, data sets, OA applications, blocks, etc). - use an additional Control Unit.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF1",
"ack": "POWER ON",
"d": "s120"
},
"g120c": {
"t": "CU: Insufficient memory",
"pg": 669,
"c": "Too many data sets are configured on this Control Unit. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- Reduce the number of data sets.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF1",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01107",
"cat": "drive",
"type": "fault",
"codes": [
"F01107",
"F1107",
"01107"
],
"title": "메모리카드 저장 실패",
"en": "Save to memory card unsuccessful",
"sub": "G120C · S120",
"meaning": "메모리카드에 저장하지 못했습니다.",
"cls": "Hardware/software error (1)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "cu",
"slug": "f01107",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 669
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2302
}
],
"per": {
"s120": {
"t": "CU: Save to memory card unsuccessful",
"pg": 2302,
"c": "A data save in the non-volatile memory was not able to be successfully carried out. - non-volatile memory is defective. - insufficient space in the non-volatile memory. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- try to save again. - replace the memory card or Control Unit.",
"cls": "Hardware / software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Save to memory card unsuccessful",
"pg": 669,
"c": "A data save to the memory card was not able to be successfully carried out. - Memory card is defective. - Insufficient space on memory card. Fault value (r0949, interpret decimal): 1: The file on the RAM was not able to be opened. 2: The file on the RAM was not able to be read. 3: A new directory could not be created on the memory card. 4: A new file could not be created on the memory card. 5: A new file could not be written on the memory card.",
"r": "- Try to save again. - Replace the memory card or Control Unit.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01112",
"cat": "drive",
"type": "fault",
"codes": [
"F01112",
"F1112",
"01112"
],
"title": "CU: 허용되지 않는 파워유닛",
"en": "CU: Power unit not permissible",
"sub": "G120C · S120",
"meaning": "이 파워유닛 조합은 허용되지 않습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "cu",
"slug": "f01112",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 669
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2303
}
],
"per": {
"s120": {
"t": "CU: Power unit not permissible",
"pg": 2303,
"c": "The connected power unit cannot be used together with this Control Unit. Fault value (r0949, interpret decimal): 1: Power unit is not supported (e.g. PM240). 2: DC/AC power unit connected to CU310 not permissible. 3: Power unit (S120M) not permitted for vector control.",
"r": "Replace the power unit that is not permissible by a component that is permissible.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "CU: Power unit not permissible",
"pg": 669,
"c": "The connected power unit cannot be used together with this Control Unit. Fault value (r0949, interpret decimal): 1: Power unit is not supported (e.g. PM340).",
"r": "Replace the power unit that is not permissible by a component that is permissible.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01205",
"cat": "drive",
"type": "fault",
"codes": [
"F01205",
"F1205",
"01205"
],
"title": "CU: 타임슬라이스 오버플로",
"en": "CU: Time slice overflow",
"sub": "G120C · S120",
"meaning": "내부 시간 할당을 초과했습니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s120"
],
"fam": "cu",
"slug": "f01205",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 670
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2306
}
],
"per": {
"s120": {
"t": "CU: Time slice overflow",
"pg": 2306,
"c": "Insufficient processing time is available for the existing topology. Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "- reduce the number of drives. - increase the sampling times.",
"cls": "Hardware / software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s120"
},
"g120c": {
"t": "CU: Time slice overflow",
"pg": 670,
"c": "Insufficient computation time. Fault value (r0949, interpret hexadecimal): Only for internal Siemens troubleshooting.",
"r": "Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01250",
"cat": "drive",
"type": "fault",
"codes": [
"F01250",
"F1250",
"01250"
],
"title": "CU: EEPROM 읽기 데이터 오류",
"en": "CU: CU-EEPROM incorrect read-only data",
"sub": "G120C · S120 · S210",
"meaning": "EEPROM 읽기 전용 데이터가 손상됐습니다.",
"cls": "Hardware/software error (1)",
"react": "NONE (OFF2)",
"ack": "POWER ON",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "cu",
"slug": "f01250",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 670
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2308
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 557
}
],
"per": {
"s120": {
"t": "CU: CU-EEPROM incorrect read-only data",
"pg": 2308,
"c": "Error when reading the read-only data of the EEPROM in the Control Unit. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- carry out a POWER ON. - replace the Control Unit.",
"cls": "Hardware / software error (1)",
"rx": "NONE (OFF2)",
"ack": "POWER ON",
"d": "s120"
},
"s210": {
"t": "CU: CU-EEPROM incorrect read-only data",
"pg": 557,
"c": "Error when reading the read-only data of the EEPROM in the Control Unit. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- carry out a POWER ON (switch-off/switch-on). - replace the Control Unit.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "CU: CU-EEPROM incorrect read-only data",
"pg": 670,
"c": "Error when reading the read-only data of the EEPROM in the Control Unit. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- Carry out a POWER ON. - Replace the Control Unit.",
"cls": "Hardware/software error (1)",
"rx": "NONE (OFF2)",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01257",
"cat": "drive",
"type": "fault",
"codes": [
"F01257",
"F1257",
"01257"
],
"title": "CU: 펌웨어 버전이 오래됨",
"en": "CU: Firmware version out of date",
"sub": "G120C",
"meaning": "컨트롤유닛 펌웨어가 사용 중인 하드웨어를 지원하지 못할 정도로 오래됐습니다. r0949 값으로 어떤 구성품이 문제인지 알 수 있습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c"
],
"fam": "cu",
"slug": "f01257",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 670
}
],
"per": {
"g120c": {
"t": "CU: Firmware version out of date",
"pg": 670,
"c": "The Control Unit firmware is too old. Fault value (r0949, interpret hexadecimal): bbbbbbaa hex: aa = unsupported component aa = 01 hex = 1 dec: The firmware being used does not support the Control Unit. aa = 02 hex = 2 dec: The firmware being used does not support the Control Unit. aa = 03 hex = 3 dec: The firmware being used does not support the Power Module. aa = 04 hex = 4 dec: The firmware being used does not support the Control Unit.",
"r": "For fault value = 1, 2, 4: - Upgrade the firmware of the Control Unit. For fault value = 3: - Upgrade the firmware of the Control Unit. - Replace the Power Module by a component that is supported.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": [],
"causes": [
"CU 펌웨어 구버전",
"파워모듈이 펌웨어에서 지원되지 않음"
],
"steps": [
"r0949 값을 확인합니다.",
"값 1·2·4면 CU 펌웨어를 업그레이드합니다.",
"값 3이면 CU 펌웨어를 올리고, 필요 시 지원되는 파워모듈로 교체합니다.",
"업데이트 후 POWER ON이 필요합니다."
],
"tia": "Startdrive → 온라인 접속 → 펌웨어 버전 확인.",
"params": [
"r0949"
],
"detail": 1
},
{
"id": "drive-f01505",
"cat": "drive",
"type": "fault",
"codes": [
"F01505",
"F1505",
"01505"
],
"title": "BICO: 접속 설정 불가",
"en": "BICO: Interconnection cannot be established",
"sub": "G120C · S120",
"meaning": "BICO 접속(신호 연결)을 만들 수 없습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "cu",
"slug": "f01505",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 672
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2334
}
],
"per": {
"s120": {
"t": "BICO: Interconnection cannot be established",
"pg": 2334,
"c": "A PROFIdrive telegram has been set (p0922). An interconnection contained in the telegram was not able to be established. Fault value (r0949, interpret decimal): Parameter receiver that should be changed.",
"r": "Establish another interconnection.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "BICO: Interconnection cannot be established",
"pg": 672,
"c": "A PROFIdrive telegram has been set (p0922). An interconnection contained in the telegram was not able to be established. Fault value (r0949, interpret decimal): Parameter receiver that should be changed.",
"r": "Establish another interconnection.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01600",
"cat": "drive",
"type": "fault",
"codes": [
"F01600",
"F1600",
"01600"
],
"title": "안전(SI P1): STOP A 동작",
"en": "SI P1 (CU): STOP A initiated",
"sub": "G120C · S120 · S210",
"meaning": "안전 기능이 STOP A를 발생시켜 CU의 모든 드라이브 펄스를 차단했습니다. STOP F에서 p9658 경과 후 STOP A로 넘어오는 경우가 많습니다.",
"cls": "Safety monitoring channel has identified an error (10)",
"react": "OFF2",
"ack": "STO 해제 후 리셋",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "safe",
"slug": "f01600",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 674
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2338
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 559
}
],
"per": {
"s120": {
"t": "SI P1 (CU): STOP A initiated",
"pg": 2338,
"c": "The drive-integrated \"Safety Integrated\" function on the Control Unit (CU) has detected a fault and initiated a STOP A (STO via the safety shutdown path of the Control Unit). - forced checking procedure of the safety shutdown path of the Control Unit unsuccessful. - subsequent response to fault F01611 (defect in a monitoring channel). Fault value (r0949, interpret decimal): 0: Stop request from monitoring channel 2. 1005: STO active although STO not selected and there is no internal STOP A present. 1010: STO inactive although STO is selected or an internal STOP A is present. 1015: Feedback signal of STO for Motor Modules connected in parallel are different. 9999: Subsequent response to fault F01611.",
"r": "- select Safe Torque Off and de-select again. - replace the Motor Module involved. For fault value = 9999: - carry out diagnostics for fault F01611. Note: CU: Control Unit MM: Motor Module SI: Safety Integrated STO: Safe Torque Off / SH: Safe standstill",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"s210": {
"t": "SI P1: STO initiated",
"pg": 559,
"c": "The \"Safety Integrated\" function integrated in the drive has identified a fault in monitoring channel 1, and has initiated STO. - forced checking procedure (test stop) of the safety switch-off signal path of monitoring channel 1 unsuccessful. - subsequent response to fault F01611 (defect in a monitoring channel). Fault value (r0949, interpret decimal): 0: Stop request from another monitoring channel. 1005: STO active, although no STO is selected and no stop response with STO is active. 1010: STO inactive, although STO is selected or a stop response with STO is active. 9999: Subsequent response to fault F01611.",
"r": "- select Safe Torque Off and deselect again. - replace drive. For fault value = 9999: - carry out diagnostics for fault F01611. Note: SI: Safety Integrated STO: Safe Torque Off",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "SI P1 (CU): STOP A initiated",
"pg": 674,
"c": "The drive-integrated \"Safety Integrated\" function on processor 1 has detected an error and initiated a STOP A. - forced checking procedure (test stop) of the safety switch-off signal path on processor 1 unsuccessful. - subsequent response to fault F01611 (defect in a monitoring channel). Fault value (r0949, interpret decimal): 0: Stop request from processor 2. 1005: Pulses suppressed although STO not selected and there is no internal STOP A present. 1010: Pulses enabled although STO is selected or an internal STOP A is present. 1011: Internal fault for the pulse enable in the Power Module. 9999: Subsequent response to fault F01611.",
"r": "- select Safe Torque Off and de-select again. - carry out a POWER ON (switch-off/switch-on) for all components. - replace Power Module involved. For fault value = 9999: - carry out diagnostics for fault F01611. Note: PM: Power Module STO: Safe Torque Off",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"d": "g120c"
}
},
"kw": [],
"causes": [
"F-DI/PROFIsafe를 통한 STO 선택",
"SI 두 채널 교차 비교 불일치(F01611 등) 후 STOP F 경과",
"안전 파라미터·배선 변경"
],
"steps": [
"먼저 선행 SI 폴트(F01611 등)를 확인합니다.",
"F-DI 배선과 PROFIsafe 통신 상태를 확인합니다.",
"STO가 선택된 상태인지 확인하고, 해제 후 리셋합니다.",
"p9658 전환 시간과 p9650 허용 시간을 확인합니다."
],
"tia": "Startdrive → Safety Integrated 진단, r9720~r9723, p9658.",
"params": [
"p9658",
"p9650",
"p9652"
],
"warn": "안전 기능은 우회하지 않습니다. 상태 확인과 공식 절차만 따르세요.",
"detail": 1
},
{
"id": "drive-f01611",
"cat": "drive",
"type": "fault",
"codes": [
"F01611",
"F1611",
"01611",
"1611"
],
"title": "안전(SI P1): 감시채널 결함",
"en": "SI P1 (CU): Defect in a monitoring channel",
"sub": "G120C · S120 · S210 · V90",
"meaning": "안전 감시 채널 두 개의 교차 비교가 맞지 않아 STOP F가 발생했습니다. 이후 p9658이 지나면 F01600(STOP A)이 함께 나옵니다.",
"cls": "Safety monitoring channel has identified an error (10)",
"react": "NONE (OFF1, OFF2, OFF3)",
"ack": "IMMEDIATELY / POWER ON",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "safe",
"slug": "f01611",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 674
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2339
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 559
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 313
}
],
"per": {
"s120": {
"t": "SI P1 (CU): Defect in a monitoring channel",
"pg": 2339,
"c": "The drive-integrated \"Safety Integrated\" function on processor 1 has detected a fault in the crosswise data comparison between the two monitoring channels and has initiated a STOP F. As a result of this fault, after the parameterized transition has expired (p9658), fault F01600 (SI CU: STOP A initiated) is output. Fault value (r0949, interpret decimal): 0: Stop request from monitoring channel 2. 1 ... 999: Number of the cross-compared data that resulted in this fault. This number is also displayed in r9795. 1: SI monitoring clock cycle (r9780, r9880). 2: SI enable safety functions (p9601, p9801). Crosswise data comparison is only carried out for the supported bits. 3: SI SGE changeover tolerance time (p9650, p9850). 4: SI transition period STOP F to STOP A (p9658, p9858). 5: SI enable Safe Brake Control (p9602, p9802). 6: SI Motion enable, safety-relevant functions (p9501, internal value). 7: SI delay time of STO for Safe Stop 1 (p9652, p9852). 8: SI PROFIsafe address (p9610, p9810). 9: SI debounce time for STO/SBC/SS1 (MM) (p9651, p9851). 10: SI delay time for initiating STO for ESR (p9697, p9897). 11: SI Safe Brake Adapter mode, BICO interconnection (p9621, p9821). 12: SI Safe Br",
"r": "Re fault value = 1 ... 5 and 7 ... 999: - check the cross data comparison that resulted in a STOP F. - carry out a POWER ON (power off/on) for all components. - upgrade the Motor Module software. - upgrade the Control Unit software. For fault value = 6: - carry out a POWER ON (power off/on) for all components. - upgrade the Motor Module software. - upgrade the Control Unit software. For fault value = 1000: - check the EP terminal at the Motor Module (contact problems). - PROFIsafe: Remove contact problems/faults at the PROFIBUS master/PROFINET controller. - check the wiring of the failsafe inputs at the TM54F (contact problems). - check the tolerance time F-DI changeover and if required, increase the value (p9650/p9850). Re fault value = 1001, 1002: - carry out a POWER ON (power off/on) for all components. - upgrade the Motor Module software. - upgrade the Control Unit software. Re fault value = 1900, 1901, 1902: - carry out a POWER ON (power off/on) for all components. - upgrade the Control Unit software. - replace Control Unit. Re fault value = 2000, 2001, 2002, 2003, 2004, 2005: - check the tolerance time SGE changeover and if required, increase the value (p9650/p9850, p9652/p98",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "NONE (OFF1, OFF2, OFF3)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"s210": {
"t": "SI P1: Defect in a monitoring channel",
"pg": 559,
"c": "The \"Safety Integrated\" function integrated in the drive has identified a fault in monitoring channel 1. As a result of this fault, after the parameterized transition time has elapsed (p9658), fault F01600 is output. Fault value (r0949, interpret decimal): 0: Stop request from another monitoring channel. 1 ... 999: Number of the cross-compared data that resulted in this fault. This number is also displayed in r9795. 2: SI enable safety functions (p9601). Crosswise data comparison is only carried out for the supported bits. 3: SI SGE changeover discrepancy time (p9650). 4: SI transition time from F01611 to STO (p9658). 5: SI enable Safe Brake Control (p9602). 6: SI Motion enable safety functions (p9501). 7: SI delay time of STO for Safe Stop 1 (p9652). 8: SI PROFIsafe address (p9610). 9: SI debounce time for STO/SBC/SS1 (p9651). 14: SI PROFIsafe telegram selection (p9611). 15: SI PROFIsafe bus failure response (p9612). 1000: Watchdog timer has expired. Within the time of approx. 5 x p9650, alternatively, the following was defined: - the signal at F-DI for STO/SS1 continually changes with time intervals less than or equal to the discrepancy time (p9650). - via PROFIsafe, STO (also as",
"r": "For fault value = 1 ... 5 and 7 ... 999: - check the data that caused the fault. - carry out a POWER ON (switch-off/switch-on) for all components. - upgrade the drive software. For fault value = 6: - carry out a POWER ON (switch-off/switch-on) for all components. - upgrade the drive software. For fault value = 1000: Check the wiring of the F-DI for STO/SS1 (contact problems). - PROFIsafe: Resolve contact problems/faults at the PROFINET controller. - check the discrepancy time, and if required, increase the value (p9650). For fault value = 1001, 1002: - carry out a POWER ON (switch-off/switch-on) for all components. - upgrade the drive software. For fault value = 1900, 1901, 1902: - carry out a POWER ON (switch-off/switch-on) for all components. - replace drive. - upgrade the drive software. For fault value = 2000, 2001, 2002, 2003: - check the discrepancy time, and if required, increase the value (p9650, p9652). - check the wiring of the safety-relevant inputs (SGE) (contact problems). - replace drive. - diagnose the other active faults and resolve the causes. Note: This fault can be acknowledged after removing the cause of the error and after correct selection/deselection of STO. ",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "SI CU: Defect detected",
"pg": 313,
"c": "The drive-integrated \"Safety Integrated\" (SI) function on the Control Unit (CU) has detected an error and initiated an STO.",
"r": "• Make sure that the high level duration of the input pulse is larger than 500 ms. • Carry out a POWER ON (power off/on) for all components. • Upgrade software. • Replace the Control Unit.",
"cls": "Safety monitor- ing channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "SI P1 (CU): Defect in a monitoring channel",
"pg": 674,
"c": "The drive-integrated \"Safety Integrated\" function on processor 1 has detected a fault in the data cross-check between the two monitoring channels and has initiated a STOP F. Fault F01600 (SI P1: STOP A initiated) is output as a consequence of this fault. Fault value (r0949, interpret decimal): 0: Stop request from the other monitoring channel. 1 ... 999: Number of the cross-compared data that resulted in this fault. This number is also displayed in r9795. 2: SI enable safety functions (p9601, p9801). Crosswise data comparison is only carried out for the supported bits. 3: SI F-DI changeover discrepancy time (p9650, p9850). 8: SI PROFIsafe address (p9610, p9810). 9: SI debounce time for STO (p9651, p9851). 1000: Watchdog timer has expired. Within the time of approx. 5 x p9650, alternatively, the following was defined: - the signal at F-DI continually changed with time intervals less than or equal to the discrepancy time (p9650/p9850). - via PROFIsafe, STO (also as subsequent response) was continually selected and deselected with time intervals less than or equal to the discrepancy time (p9650/p9850). 1001, 1002: Initialization error, change timer / check timer. 1950: Module temperat",
"r": "For fault values 1 ... 999 described in \"Cause\": - Check the cross data comparison that resulted in a STOP F. - Carry out a POWER ON (switch-off/switch-on). For fault value = 1000: - Check the wiring of the F-DI (contact problems). - PROFIsafe: Remove contact problems/faults at the PROFIBUS master/PROFINET controller. - Check the discrepancy time, and if required, increase the value (p9650/p9850). For fault value = 1001, 1002: - Carry out a POWER ON (switch-off/switch-on). For fault value = 1950, 1951: - Operate the Control Unit in the permissible temperature range. - Replace Control Unit. For fault value = 2000, 2001, 2002, 2003: - Check the discrepancy time F-DI changeover and if required, increase the value (p9650/p9850). - Check the wiring of the F-DI (contact problems). - Check the causes of the STO selection in r9772. For fault value = 6000: - Carry out a POWER ON (switch-off/switch-on). - Upgrade firmware to later version. - Contact Technical Support. - Replace Control Unit. For fault value = 6064: - Check the setting of the value in the F parameter F_Dest_Add at the PROFIsafe device. - Check the setting of the PROFIsafe address on processor 1 (p9610) and on processor 2 (p98",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "NONE (OFF1, OFF2, OFF3)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "g120c"
}
},
"kw": [],
"causes": [
"SI 파라미터·펌웨어 불일치",
"F-DI·PROFIsafe 접점 문제",
"모터모듈·CU 소프트웨어 버전 차이"
],
"steps": [
"r0949 값을 확인합니다(0: 채널2 정지 요청, 1~999: 비교 실패 데이터 번호, 1000: EP 단자/PROFIsafe 접점).",
"전 구성에 POWER ON을 수행합니다.",
"CU·모터모듈 소프트웨어 버전을 맞춥니다.",
"F-DI 배선과 PROFIsafe 통신을 확인합니다."
],
"tia": "Startdrive → Safety 진단, r9720~r9723, r0949.",
"params": [
"r0949",
"p9658"
],
"warn": "안전 기능은 우회하지 않습니다.",
"detail": 1,
"alt": [
{
"c": "F1611",
"t": "안전(SI CU): 결함 검출",
"en": "SI CU: Defect detected"
}
]
},
{
"id": "drive-f01650",
"cat": "drive",
"type": "fault",
"codes": [
"F01650",
"F1650",
"01650"
],
"title": "안전(SI P1): 승인시험 필요",
"en": "SI P1 (CU): Acceptance test required",
"sub": "G120C · S120 · S210",
"meaning": "안전 기능 승인시험이 필요합니다.",
"cls": "Safety monitoring channel has identified an error (10)",
"react": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "safe",
"slug": "f01650",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 679
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2350
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 566
}
],
"per": {
"s120": {
"t": "SI P1 (CU): Acceptance test required",
"pg": 2350,
"c": "The drive-integrated \"Safety Integrated\" function on monitoring channel 1 requires an acceptance test. Note: This fault results in a STOP A that can be acknowledged. Fault value (r0949, interpret decimal): 130: Safety parameters for monitoring channel 2 not available. Note: This fault value is always output when Safety Integrated is commissioned for the first time. 1000: Reference and actual checksum on monitoring channel 1 are not identical (booting). - as a result of the changed current controller sampling time (p0115[0]), the clock cycle time for the Safety Integrated Basic Functions (r9780) was adapted. - at least one checksum-checked piece of data is defective. - Safety parameters set offline and loaded into the Control Unit. 2000: Reference and actual checksum on monitoring channel 1 are not identical (commissioning mode). - reference checksum on monitoring channel 1 incorrectly entered (p9799 not equal to r9798). - when de-activating the safety functions, p9501 or p9503 were not deleted. 2001: Reference and actual checksum on monitoring channel 2 are not identical (commissioning mode). - reference checksum on monitoring channel 2 incorrectly entered (p9899 not equal to r9898",
"r": "For fault value = 130: - carry out safety commissioning routine. For fault value = 1000: - check the Safety Integrated Basic Functions (r9780) and adapt the reference checksum (p9799). - again carry out safety commissioning routine. - replace the memory card or Control Unit. - Using STARTER, activate the safety parameters for the drive involved (change settings, copy parameters, activate settings). For fault value = 2000: - check the safety parameters on monitoring channel 1 and adapt the reference checksum (p9799). For fault value = 2001: - check the safety parameters on monitoring channel 2 and adapt the reference checksum (p9899). For fault value = 2002: - check the enable the safety-related functions on both monitoring channels (p9601 = p9801). Re fault value = 2003, 2004, 2005: - Carry out an acceptance test and generate an acceptance report. The procedure when carrying out an acceptance test as well as an example of the acceptance report are provided in the following literature: SINAMICS S120 Function Manual Safety Integrated The fault with fault value 2005 can only be acknowledged when the \"STO\" function is de-selected. For fault value = 2010: - check the enable the safety-r",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"s210": {
"t": "SI P1: Acceptance test required",
"pg": 566,
"c": "The \"Safety Integrated\" function on monitoring channel 1 requires an acceptance test. Note: This fault results in an STO that can be acknowledged. Fault value (r0949, interpret decimal): 130: Safety parameters for monitoring channel 2 not available. Note: This fault value is always output when Safety Integrated is commissioned for the first time. 1000: Reference and actual checksum in monitoring channel 1 are not identical (booting). - safety parameters set offline and loaded to the drive. - at least one checksum-checked piece of data is defective. 2000: Reference and actual checksum in monitoring channel 1 are not identical (commissioning mode). 2001: Reference and actual checksum in monitoring channel 2 are not identical (commissioning mode). 2002: Enable of safety-related functions between the two monitoring channels differ. 2003: Acceptance test is required as a safety parameter has been changed. 2004: An acceptance test is required because a project with enabled safety-functions has been downloaded. 2005: The safety logbook has identified that the safety checksums have changed. 2010: Safe brake control enable different between both monitoring channels. 2020: Error when saving ",
"r": "For fault value = 130: - carry out safety commissioning routine. For fault value = 1000: - again carry out safety commissioning routine. - replace the memory card or drive. For fault value = 2000: - confirm the data change using the commissioning tool. For fault value = 2001: - confirm the data change using the commissioning tool. For fault value = 2002: - using the commissioning tool, copy the safety parameters and confirm the data change. For fault value = 2003, 2004, 2005: - carry out an acceptance test and generate an acceptance report. Note: The fault with fault value 2005 can only be acknowledged when the \"STO\" function is deselected. For fault value = 2010: - check that safe brake control is enabled. - using the commissioning tool, copy the safety parameters and confirm the data change. For fault value = 2020: - again carry out safety commissioning routine. - replace the memory card or drive. For fault value = 3003: - carry out the function checks for the modified hardware and generate an acceptance report. For fault value = 3005: - carry out the function checks for the modified hardware and generate an acceptance report. Note: The fault with fault value 3005 can only be ack",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "SI P1 (CU): Acceptance test required",
"pg": 679,
"c": "The drive-integrated \"Safety Integrated\" function on processor 1 requires an acceptance test. Note: This fault results in a STOP A that can be acknowledged. Fault value (r0949, interpret decimal): 130: Safety parameters for processor 2 not available. Note: This fault value is always output when Safety Integrated is commissioned for the first time. 1000: Reference and actual checksum on processor 1 are not identical (booting). - at least one checksum-checked piece of data is defective. 2000: Reference and actual checksum on processor 1 are not identical (commissioning mode). - reference checksum incorrectly entered on processor 1 (p9799 not equal to r9798). 2001: Reference and actual checksum on processor 2 are not identical (commissioning mode). - reference checksum incorrectly entered on processor 2 (p9899 not equal to r9898). 2002: Enable of safety-related functions between the processor 1 and processor 2 differ (p9601 not equal to p9801). 2003: Acceptance test is required as a safety parameter has been changed. 2004: An acceptance test is required because a project with enabled safety-functions has been downloaded. 2005: The Safety logbook has identified that a functional safety",
"r": "For fault value = 130: - Carry out safety commissioning routine. For fault value = 1000: - Again carry out safety commissioning routine. - Replace the memory card or Control Unit. - Using STARTER, activate the safety parameters for the drive involved (change settings, copy parameters, activate settings). For fault value = 2000: - check the safety parameters on processor 1 and adapt the reference checksum (p9799). For fault value = 2001: - check the safety parameters on processor 2 and adapt the reference checksum (p9899). For fault value = 2002: - enable the safety-related functions on processor 1 and check processor 2 (p9601 = p9801). For fault value = 2003, 2004, 2005: - Carry out an acceptance test and generate an acceptance report. The fault with fault value 2005 can only be acknowledged when the \"STO\" function is de-selected. For fault value = 2010: - check the enable the safety-related brake control on both monitoring channels (p9602 = p9802). For fault value = 2020: - Again carry out safety commissioning routine. - Replace the memory card or Control Unit. For fault value = 9999: - carry out diagnostics for the other safety-related fault that is present. Note: STO: Safe Torqu",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f01910",
"cat": "comm",
"type": "fault",
"codes": [
"F01910",
"F1910",
"01910",
"1910"
],
"title": "필드버스: 설정값 타임아웃",
"en": "Fieldbus interface setpoint timeout",
"sub": "G120C · S120 · S210 · V90",
"meaning": "필드버스에서 설정값 수신이 끊겼습니다. 감시 시간 p2040 안에 설정값이 오지 않으면 설정된 정지 반응으로 폴트가 납니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "comm",
"slug": "f01910",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 687
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2419
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 598
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 313
}
],
"per": {
"s120": {
"t": "Fieldbus: setpoint timeout",
"pg": 2419,
"c": "The reception of setpoints from the fieldbus interface (onboard, PROFIBUS/PROFINET/USS) has been interrupted. - bus connection interrupted. - controller switched off. - controller set into the STOP state. See also: p2040, p2047 (PROFIBUS additional monitoring time)",
"r": "Restore the bus connection and set the controller to RUN. Note regarding PROFIBUS slave redundancy: For operation on a Y link, it must be ensured that \"DP alarm mode = DPV1\" is set in the slave parameterization.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "Infeed: OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Fieldbus: setpoint timeout",
"pg": 598,
"c": "The reception of setpoints from the fieldbus interface (onboard, PROFIBUS/PROFINET/USS) has been interrupted. - bus connection interrupted. - controller switched off. - controller set into the STOP state.",
"r": "Restore the bus connection and set the controller to RUN. Note regarding PROFIBUS slave redundancy: For operation on a Y link, it must be ensured that \"DP alarm mode = DPV1\" is set in the slave parameterization.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF3",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Fieldbus: setpoint timeout",
"pg": 313,
"c": "The reception of setpoints from the fieldbus interface (Modbus/USS) has been interrupted. • Bus connection interrupted. • Controller switched off. • Controller set into the STOP state.",
"r": "Restore the bus connection and set the con- troller to RUN.",
"cls": "Communication to the higher-level controller faulted (9)",
"rx": "OFF3",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Fieldbus interface setpoint timeout",
"pg": 687,
"c": "The reception of setpoints from the fieldbus interface has been interrupted. - bus connection interrupted. - communication partner switched off. For PROFIBUS: - PROFIBUS master set into the STOP state. See also: p2040 (Fieldbus interface monitoring time), p2047 (PROFIBUS additional monitoring time)",
"r": "Ensure bus connection has been established and switch on communication partner. - if required, adapt p2040. For PROFIBUS: - set the PROFIBUS master to the RUN state. - if the error is repeated, check the set response monitoring in the bus configuration (HW Config). - Device redundancy: When operated on a Y-Link, it must be ensured that \"DP alarm mode = DPV1\" is set in the device parameterization.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"버스 연결 단선·불량",
"상위 컨트롤러 전원 OFF",
"컨트롤러가 STOP 상태",
"p2040 감시 시간이 너무 짧음"
],
"steps": [
"버스 케이블과 커넥터를 확인합니다.",
"상위 PLC/마스터가 RUN인지 확인합니다.",
"p2040을 현장 스캔 주기에 맞게 조정합니다.",
"PROFIBUS면 마스터 설정과 감시 시간을 확인합니다."
],
"tia": "Startdrive → p2040, p2047. TIA에서는 OB86/OB82와 PN 진단 동시 확인.",
"params": [
"p2040",
"p2047"
],
"detail": 1,
"alt": [
{
"c": "F1910",
"t": "필드버스: 설정값 타임아웃",
"en": "Fieldbus: setpoint timeout"
}
]
},
{
"id": "drive-f07011",
"cat": "drive",
"type": "fault",
"codes": [
"F07011",
"F7011",
"07011",
"7011"
],
"title": "드라이브: 모터 과열",
"en": "Drive: Motor overtemperature",
"sub": "G120C · S120 · S210 · V90",
"meaning": "모터 온도(측정값 또는 열 모델 계산값)가 폴트 임계값(p0605)을 넘었거나, 경고 임계(p0604) 초과 후 타이머(p0606)가 만료됐습니다. p0610에 설정된 반응이 동작합니다.",
"cls": "Motor overload (8)",
"react": "OFF2 (NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07011",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 696
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2476
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 602
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 313
}
],
"per": {
"s120": {
"t": "Drive: Motor overtemperature",
"pg": 2476,
"c": "KTY84: The motor temperature has exceeded the fault threshold (p0605) or the timer (p0606) after the alarm threshold was exceeded (p0604) has expired. PTC, bimetallic NC contact: The response threshold of 1650 Ohm was exceeded (for SME p4600 ... p4603 or for TM120 p4610 ... p4613 = 10, 30), or the timer (p0606) has expired after 1650 Ohm has been exceeded (for SME p4600 ... p4603 or for TM120 p4610 ... p4613 = 12, 32). Motor temperature model: The calculated motor temperature is too high. Possible causes: - motor overloaded. - motor ambient temperature too high. - PTC / bimetallic NC contact: Wire breakage or sensor not connected. - Motor temperature model incorrectly parameterized. Hysteresis:2K Fault value (r0949, interpret decimal): 1, 2, 3, 4: Number of the temperature channel leading to the message (for SME/TM120 (p0601 = 10, 11)). 200: Motor temperature model 1 (I2t): Temperature too high (p0615). 300: Motor temperature model 3: After the monitoring time has expired, the temperature is still higher than the alarm threshold (p5398). 301: Motor temperature model 3: Temperature too high (p5399) or the model is not parameterized. 302: Motor temperature model 3: Encoder temperatur",
"r": "- Reduce the motor load. - check the ambient temperature and the motor ventilation. - check the wiring and temperature sensor connection. - check monitoring limits. - check the encoder type (p0404). - check the motor type (p0300, p0301). - check activation of the motor temperature model (p0612). - check the motor temperature model parameters. - check the encoder (p0404). See also: p0351, p0604, p0605, p0606, p0612, p0617, p0618, p0619, p0625, p0626, p0627, p0628, r5397",
"cls": "Motor overload (8)",
"rx": "OFF2 (NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Motor overtemperature",
"pg": 602,
"c": "The calculated motor temperature is too high. Possible causes: - motor overloaded. - motor ambient temperature too high. - sensor wire breakage Fault value (r0949, interpret decimal): 200: Motor temperature model 1 (I2t): temperature too high. 300: Motor temperature model 3: after the monitoring time has expired, the temperature is still higher than the alarm threshold. 301: Motor temperature model 3: temperature is too high, or the model has not been parameterized. 302: Motor temperature model 3: Encoder temperature is not within the valid range.",
"r": "- reduce the motor load. - check the ambient temperature and the motor ventilation. - check the wiring and temperature sensor connection. - check monitoring limits. Faults and alarms 17.2 List of faults and alarms",
"cls": "Motor overload (8)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Motor overtemperature",
"pg": 313,
"c": "• Motor overloaded • Motor surrounding temperature too high • Wire breakage or sensor not connect- ed • Motor temperature model incorrectly parameterized Cause",
"r": "• Reduce the motor load. • Check the surrounding temperature and the motor ventilation. • Check the wiring and the connection. • Check the motor temperature model pa- rameters. 311 Remedy",
"cls": "Motor overload (8)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: Motor overtemperature",
"pg": 696,
"c": "KTY84/PT1000: The motor temperature has exceeded the fault threshold (p0605) or the timer (p0606) after the alarm threshold was exceeded (p0604) has expired. The response parameterized in p0610 becomes active. The alarm is withdrawn if the response threshold for wire breakage or sensor not connected is exceeded (R > 2120 Ohm). PTC or bimetallic NC contact: The response threshold of 1650 Ohm was exceeded or the NC contact opened and the timer (p0606) has expired. The response parameterized in p0610 becomes active. Possible causes: - motor is overloaded. - motor ambient temperature too high. - wire breakage or sensor not connected. Fault value (r0949, interpret decimal): 200: Motor temperature model 1 (I2t): temperature too high. See also: p0604, p0605, p0606, p0612, p0613, p0625, p0626, p0627, p0628",
"r": "- reduce the motor load. - check the ambient temperature and the motor ventilation. - check the wiring and the connection of the PTC or bimetallic NC contact. See also: p0604, p0605, p0606, p0612, p0625, p0626, p0627, p0628",
"cls": "Motor overload (8)",
"rx": "OFF2 (NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"모터 과부하(부하 또는 부하 스텝 과대)",
"모터 주변 온도가 높음",
"온도센서 배선 단선·미연결(KTY 1630Ω 초과, PTC 1650Ω 초과)",
"모터 온도 모델 설정(p0612)·모터 형식(p0300) 불일치",
"엔코더 형식(p0404) 불일치로 온도 평가 오류"
],
"steps": [
"r0035(모터 온도)와 r0949 값을 먼저 읽습니다. r0949=200이면 열 모델(I2t) 계산값 초과입니다.",
"부하를 줄이고 모터 주변 온도·냉각(팬·방열)을 확인합니다.",
"온도센서 배선과 커넥터(단선·미연결)를 확인합니다.",
"p0604(경고)·p0605(폴트)·p0606(지연)이 모터 허용온도와 맞는지 확인합니다.",
"모터 형식 p0300/p0301, 엔코더 형식 p0404, 온도 모델 활성 p0612를 대조합니다.",
"냉각 후에도 반복되면 부하 사이클과 모터 용량을 다시 검토합니다."
],
"tia": "Startdrive → r0035, r0949, p0604~p0606. TIA에서는 SINA_PARA로 온도 파라미터 판독.",
"params": [
"r0035",
"r0949",
"p0604",
"p0605",
"p0606",
"p0610",
"p0612"
],
"detail": 1,
"alt": [
{
"c": "F7011",
"t": "모터 과열",
"en": "Motor overtemperature"
}
]
},
{
"id": "drive-f07016",
"cat": "drive",
"type": "fault",
"codes": [
"F07016",
"F7016",
"07016"
],
"title": "드라이브: 모터 온도센서 고장",
"en": "Drive: Motor temperature sensor fault",
"sub": "G120C · S120",
"meaning": "p0600/p0601에 설정한 모터 온도센서 평가에서 오류가 났습니다. 단선(KTY 1630Ω 초과)이나 저항 과소(PTC 20Ω 미만, KTY 50Ω 미만)입니다.",
"cls": "External measured value / signal state outside the permissible range (16)",
"react": "OFF1 (NONE, OFF2, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07016",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 697
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2480
}
],
"per": {
"s120": {
"t": "Drive: Motor temperature sensor fault",
"pg": 2480,
"c": "An error was detected when evaluating the temperature sensor set in p0600 and p0601. Possible causes: - wire breakage or sensor not connected (KTY: R > 1630 Ohm). - measured resistance too low (PTC: R < 20 Ohm, KTY: R < 50 Ohm). Note: If alarm A07015 is present, the time in p0607 is started. If the fault is still present after this time has expired, then fault",
"r": "",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF1 (NONE, OFF2, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Motor temperature sensor fault",
"pg": 697,
"c": "An error was detected when evaluating the temperature sensor set in p0601. Possible causes: - wire breakage or sensor not connected (KTY: R > 2120 Ohm, PT1000: R > 2120 Ohm). - measured resistance too low (PTC: R < 20 Ohm, KTY: R < 50 Ohm, PT1000: R < 603 Ohm). Note: If alarm A07015 is present, the time in p0607 is started. If the fault is still present after this time has expired, then fault",
"r": "",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF1 (NONE, OFF2, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"온도센서 배선 단선·미연결",
"센서 저항이 비정상적으로 낮음(단락)",
"센서 형식 설정과 실제 센서 불일치"
],
"steps": [
"온도센서 배선과 커넥터를 확인합니다.",
"센서 저항을 측정해 단선·단락을 구분합니다.",
"p0600/p0601 설정이 실제 센서(KTY/PTC/PT1000)와 맞는지 확인합니다.",
"A07015가 함께 있으면 p0607 지연 후 폴트로 전환됩니다."
],
"tia": "Startdrive → r0035, p0600, p0601.",
"params": [
"r0035",
"p0600",
"p0601",
"p0607"
],
"detail": 1
},
{
"id": "drive-f07080",
"cat": "drive",
"type": "fault",
"codes": [
"F07080",
"F7080",
"07080"
],
"title": "드라이브: 제어 파라미터 오류",
"en": "Drive: Incorrect control parameter",
"sub": "G120C · S120",
"meaning": "제어 방식과 파라미터 조합이 맞지 않습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY (POWER ON)",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07080",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 698
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2481
}
],
"per": {
"s120": {
"t": "Drive: Incorrect control parameter",
"pg": 2481,
"c": "The closed-loop control parameters have been parameterized incorrectly (e.g. p0356 = L_spread = 0). Fault value (r0949, interpret decimal): The fault value includes the parameter number involved. The following parameter numbers only occur as fault values for vector drives: p0310, for synchronous motors: p0341, p0344, p0350, p0357 The following parameter numbers do not occur as fault values for synchronous motors: p0354, p0358, p0360 See also: p0310, p0311, p0341, p0344, p0350, p0354, p0356, p0357, p0358, p0360, p0400, p0404, p0408, p0640, p1082, r1082, p1300",
"r": "Modify the parameter indicated in the fault value (r0949) (e.g. p0640 = current limit > 0). See also: p0311, p0341, p0344, p0350, p0354, p0356, p0358, p0360, p0400, p0404, p0408, p0640, p1082, r1082",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"g120c": {
"t": "Drive: Incorrect control parameter",
"pg": 698,
"c": "The closed-loop control parameters have been parameterized incorrectly (e.g. p0356 = L_spread = 0). Fault value (r0949, interpret decimal): The fault value includes the parameter number involved. See also: p0310, p0311, p0341, p0344, p0350, p0354, p0356, p0357, p0358, p0360, p0640, p1082, p1300",
"r": "Modify the parameter indicated in the fault value (r0949) (e.g. p0640 = current limit > 0). See also: p0311, p0341, p0344, p0350, p0354, p0356, p0358, p0360, p0640, p1082",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY (POWER ON)",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07082",
"cat": "drive",
"type": "fault",
"codes": [
"F07082",
"F7082",
"07082"
],
"title": "매크로 실행 불가",
"en": "Macro: Execution not possible",
"sub": "G120C · S120",
"meaning": "매크로 실행 조건이 맞지 않아 실행할 수 없습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07082",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 698
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2481
}
],
"per": {
"s120": {
"t": "Macro: Execution not possible",
"pg": 2481,
"c": "The macro cannot be executed. Fault value (r0949, interpret hexadecimal): ccccbbaa hex: cccc = preliminary parameter number, bb = supplementary information, aa = fault cause Fault causes for the trigger parameter itself: 19: Called file is not valid for the trigger parameter. 20: Called file is not valid for parameter 15. 21: Called file is not valid for parameter 700. 22: Called file is not valid for parameter 1000. 23: Called file is not valid for parameter 1500. 24: Data type of a TAG is incorrect (e.g. Index, number or bit is not U16). Fault causes for the parameters to be set: 25: Error level has an undefined value. 26: Mode has an undefined value. 27: A value was entered as string in the tag value that is not \"DEFAULT\". 31: Entered drive object type unknown. 32: A device was not able to be found for the determined drive object number. 34: A trigger parameter was recursively called. 35: It is not permissible to write to the parameter via macro. 36: Check, writing to a parameter unsuccessful, parameter can only be read, not available, incorrect data type, value range or assignment incorrect. 37: Source parameter for a BICO interconnection was not able to be determined. 38: An i",
"r": "- check the parameter involved. - check the macro file and BICO interconnection. See also: p0015, p0700, p1000, p1500",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Macro: Execution not possible",
"pg": 698,
"c": "The macro cannot be executed. Fault value (r0949, interpret hexadecimal): ccccbbaa hex: cccc = preliminary parameter number, bb = supplementary information, aa = fault cause Fault causes for the trigger parameter itself: 19: Called file is not valid for the trigger parameter. 20: Called file is not valid for parameter 15. 21: Called file is not valid for parameter 700. 22: Called file is not valid for parameter 1000. 23: Called file is not valid for parameter 1500. 24: Data type of a TAG is incorrect (e.g. Index, number or bit is not U16). Fault causes for the parameters to be set: 25: Error level has an undefined value. 26: Mode has an undefined value. 27: A value was entered as string in the tag value that is not \"DEFAULT\". 31: Entered drive object type unknown. 32: A device was not able to be found for the determined drive object number. 34: A trigger parameter was recursively called. 35: It is not permissible to write to the parameter via macro. 36: Check, writing to a parameter unsuccessful, parameter can only be read, not available, incorrect data type, value range or assignment incorrect. 37: Source parameter for a BICO interconnection was not able to be determined. 38: An i",
"r": "- check the parameter involved. - check the macro file and BICO interconnection. See also: p0015 (Macro drive unit), p1000 (Speed setpoint selection)",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07220",
"cat": "drive",
"type": "fault",
"codes": [
"F07220",
"F7220",
"07220",
"7220"
],
"title": "드라이브: PLC 마스터 제어 없음",
"en": "Drive: Master control by PLC missing",
"sub": "G120C · S120 · S210 · V90",
"meaning": "PLC 제어권(마스터 제어) 신호가 오지 않습니다. STW1.10과 통신 상태를 확인합니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "OFF1 (NONE, OFF2, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07220",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 700
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2486
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 605
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 314
}
],
"per": {
"s120": {
"t": "Drive: Master control by PLC missing",
"pg": 2486,
"c": "The \"master control by PLC\" signal was missing in operation. - interconnection of the binector input for \"master control by PLC\" is incorrect (p0854). - the higher-level control has withdrawn the \"master control by PLC\" signal. - data transfer via the fieldbus (master/drive) was interrupted.",
"r": "- check the interconnection of the binector input for \"master control by PLC\" (p0854). - check the \"master control by PLC\" signal and, if required, switch in. - check the data transfer via the fieldbus (master/drive). Note: If the drive should continue to operate after withdrawing \"master control by PLC\" then fault response must be parameterized to NONE or the message type should be parameterized as alarm.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "Infeed: OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Master control by PLC missing",
"pg": 605,
"c": "The \"master control by PLC\" signal was missing in operation. - interconnection of the binector input for \"master control by PLC\" is incorrect (p0854). - the higher-level control has withdrawn the \"master control by PLC\" signal. - data transfer via the fieldbus (master/drive) was interrupted.",
"r": "- check the interconnection of the binector input for \"master control by PLC\" (p0854). - check the \"master control by PLC\" signal and, if required, switch in. - check the data transfer via the fieldbus (master/drive). Note: If the drive should continue to operate after withdrawing \"master control by PLC\" then fault response must be parameterized to NONE or the message type should be parameterized as alarm.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Drive: Master control by PLC missing",
"pg": 314,
"c": "The \"master control by PLC\" signal was missing in operation. • Input for \"master control by PLC\" is incorrect. • The higher-level control has with- drawn the \"master control by PLC\" sig- nal. • Data transfer via the fieldbus (mas- ter/drive) was interrupted.",
"r": "• Check the input for \"master control by PLC\". • Check the \"master control by PLC\" signal and, if required, switch in. • Check the data transfer via the fieldbus (master/drive).",
"cls": "Communication to the higher-level controller faulted (9)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: Master control by PLC missing",
"pg": 700,
"c": "The \"master control by PLC\" signal was missing in operation. - Interconnection of the binector input for \"master control by PLC\" is incorrect (p0854). - The higher-level control has withdrawn the \"master control by PLC\" signal. - Data transfer via the fieldbus (higher-level control/drive) was interrupted.",
"r": "- Check the interconnection of the binector input for \"master control by PLC\" (p0854). - Check the \"master control by PLC\" signal and, if required, switch in. - Check the data transfer from the higher-level control system to the drive via the fieldbus. Note: If the drive should continue to operate after withdrawing \"master control by PLC\" then fault response must be parameterized to NONE or the message type should be parameterized as alarm.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF1 (NONE, OFF2, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"alt": [
{
"c": "F7220",
"t": "PLC 마스터 제어 없음",
"en": "Drive: Master control by PLC missing"
}
]
},
{
"id": "drive-f07300",
"cat": "drive",
"type": "fault",
"codes": [
"F07300",
"F7300",
"07300"
],
"title": "드라이브: 라인 접촉기 피드백 없음",
"en": "Drive: Line contactor feedback signal missing",
"sub": "G120C · S120",
"meaning": "라인 접촉기 보조접점 피드백이 오지 않습니다(p0863).",
"cls": "Auxiliary unit faulted (20)",
"react": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07300",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 700
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2487
}
],
"per": {
"s120": {
"t": "Drive: Line contactor feedback signal missing",
"pg": 2487,
"c": "- the line contactor was not able to be closed within the time in p0861. - the line contactor was not able to be opened within the time in p0861. - the line contactor dropped out during operation - the line contactor has closed although the drive converter is powered down.",
"r": "- check the setting of p0860. - check the feedback circuit from the line contactor. - increase the monitoring time in p0861. See also: p0860 (Line contactor feedback signal), p0861 (Line contactor monitoring time)",
"cls": "Auxiliary unit faulted (20)",
"rx": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Line contactor feedback signal missing",
"pg": 700,
"c": "- the line contactor was not able to be closed within the time in p0861. - the line contactor was not able to be opened within the time in p0861. - the line contactor dropped out during operation - the line contactor has closed although the drive converter is switched off.",
"r": "- check the setting of p0860. - check the feedback circuit from the line contactor. - increase the monitoring time in p0861. See also: p0860 (Line contactor feedback signal), p0861 (Line contactor monitoring time)",
"cls": "Auxiliary unit faulted (20)",
"rx": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07330",
"cat": "drive",
"type": "fault",
"codes": [
"F07330",
"F7330",
"07330"
],
"title": "플라잉 스타트: 탐색 전류 부족",
"en": "Flying restart: Measured search current too low",
"sub": "G120C · S120",
"meaning": "회전 중 재시동(플라잉 스타트) 탐색 전류가 너무 작습니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07330",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 701
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2489
}
],
"per": {
"s120": {
"t": "Flying restart: Measured search current too low",
"pg": 2489,
"c": "During a flying restart, it was identified that the search current reached is too low. It is possible that the motor is not connected.",
"r": "Check the motor feeder cables.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Flying restart: Measured search current too low",
"pg": 701,
"c": "During a flying restart, it was identified that the search current reached is too low. It is possible that the motor is not connected.",
"r": "Check the motor feeder cables.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07404",
"cat": "drive",
"type": "fault",
"codes": [
"F07404",
"F7404",
"07404",
"7404"
],
"title": "드라이브: DC링크 전압(Vdc_max) 감시",
"en": "Drive: DC link voltage monitoring Vdc_max",
"sub": "G120C · S120 · V90",
"meaning": "DC링크 전압 감시(p1240 = 4 또는 6)가 활성인 상태에서 상한 임계(p1244)에 도달했습니다.",
"cls": "DC link overvoltage (4)",
"react": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"v90"
],
"fam": "drive",
"slug": "f07404",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 703
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2493
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 315
}
],
"per": {
"s120": {
"t": "Drive: Upper DC link voltage threshold reached",
"pg": 2493,
"c": "The DC link voltage monitoring is active (p1240 = 4, 6) and the upper DC link voltage threshold (p1244) was reached in the \"Operation\" state.",
"r": "- check the line supply voltage. - check the infeed unit or the Braking Module. - increase the upper DC link voltage threshold (p1244). - if necessary, deactivate the DC link voltage monitoring (p1240 = 0).",
"cls": "DC link overvoltage (4)",
"rx": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"v90": {
"t": "Upper DC link voltage threshold reached",
"pg": 315,
"c": "The DC link voltage monitoring is active and the upper DC link voltage threshold was reached in the \"Operation\" state.",
"r": "• Check the line supply voltage. • Check the infeed module or the brake module. • Increase the upper DC link voltage thresh- old. • Switch out (disable) the DC link voltage monitoring.",
"cls": "DC link over- voltage (4)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: DC link voltage monitoring Vdc_max",
"pg": 703,
"c": "The monitoring of the DC link voltage p1284 has responded (only U/f control).",
"r": "- check the line supply voltage. - check the braking module. - adapt the device supply voltage (p0210). - adapt the DC link voltage monitoring (p1284).",
"cls": "DC link overvoltage (4)",
"rx": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"전원 전압이 높음",
"인피드·제동모듈 동작 이상",
"p1244 상한 임계가 실제보다 낮음"
],
"steps": [
"r0070 DC링크 전압과 입력 전압을 확인합니다.",
"인피드·제동모듈(Braking Module) 상태를 확인합니다.",
"p1244 상한 임계를 실제 전압에 맞게 조정합니다.",
"필요 시 감시를 끕니다(p1240 = 0)."
],
"tia": "Startdrive → r0070, p1240, p1244.",
"params": [
"r0070",
"p1240",
"p1244"
],
"detail": 1,
"alt": [
{
"c": "F7404",
"t": "DC링크 상한 전압 도달",
"en": "Upper DC link voltage threshold reached"
}
]
},
{
"id": "drive-f07405",
"cat": "drive",
"type": "fault",
"codes": [
"F07405",
"F7405",
"07405"
],
"title": "드라이브: 운동에너지 버퍼링 최저속도 미달",
"en": "Drive: Kinetic buffering minimum speed fallen below",
"sub": "G120C · S120",
"meaning": "정전 보상(kinetic buffering) 중 속도가 최저치 아래로 떨어졌습니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07405",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 703
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2494
}
],
"per": {
"s120": {
"t": "Drive: Kinetic buffering minimum speed not reached",
"pg": 2494,
"c": "During kinetic buffering the speed fell below minimum speed (p1257 or p1297 for vector drives with U/f control) and the line supply did not return.",
"r": "Check the speed threshold for the Vdc_min controller (kinetic buffering) (p1257, p1297). See also: p1257 (Vdc_min controller speed threshold), p1297 (Vdc_min controller speed threshold (U/f))",
"cls": "Application / technological function faulted (17)",
"rx": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Kinetic buffering minimum speed fallen below",
"pg": 703,
"c": "During kinetic buffering the speed fell below minimum speed (p1257 or p1297 for vector drives with U/f control) and the line supply did not return.",
"r": "Check the speed threshold for the Vdc_min controller (kinetic buffering) (p1257, p1297). See also: p1257 (Vdc_min controller speed threshold), p1297 (Vdc_min controller speed threshold (U/f))",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07406",
"cat": "drive",
"type": "fault",
"codes": [
"F07406",
"F7406",
"07406"
],
"title": "드라이브: 운동에너지 버퍼링 시간 초과",
"en": "Drive: Kinetic buffering maximum time exceeded",
"sub": "G120C · S120",
"meaning": "정전 보상 시간이 한계를 넘었습니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07406",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 703
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2494
}
],
"per": {
"s120": {
"t": "Drive: Kinetic buffering maximum time exceeded",
"pg": 2494,
"c": "The maximum buffer time (p1255 and p1295 for vector drives with U/f control) has been exceeded without the line supply having returned.",
"r": "Check the time threshold for Vdc-min controller (kinetic buffering) (p1255, p1295). See also: p1255 (Vdc_min controller time threshold), p1295 (Vdc_min controller time threshold (U/f))",
"cls": "Application / technological function faulted (17)",
"rx": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Kinetic buffering maximum time exceeded",
"pg": 703,
"c": "The maximum buffer time (p1255 and p1295 for vector drives with U/f control) has been exceeded without the line supply having returned.",
"r": "Check the time threshold for Vdc-min controller (kinetic buffering) (p1255, p1295). See also: p1255 (Vdc_min controller time threshold), p1295 (Vdc_min controller time threshold (U/f))",
"cls": "Application/technological function faulted (17)",
"rx": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07410",
"cat": "drive",
"type": "fault",
"codes": [
"F07410",
"F7410",
"07410",
"7410"
],
"title": "드라이브: 전류제어기 출력 포화",
"en": "Drive: Current controller output limited",
"sub": "G120C · S120 · S210 · V90",
"meaning": "전류 실제값이 0인데 Uq 설정이 16ms 이상 한계에 머물렀습니다. 모터가 실제로 연결되지 않았거나 전류가 흐르지 않는 상태입니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07410",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 703
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2495
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 606
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 315
}
],
"per": {
"s120": {
"t": "Drive: Current controller output limited",
"pg": 2495,
"c": "The condition \"I_act = 0 and Uq_set_1 longer than 16 ms at its limit\" is present and can be caused by the following: - motor not connected or motor contactor open. - no DC link voltage present. - Motor Module defective.",
"r": "- connect the motor or check the motor contactor. - check the DC link voltage (r0070). - check the Motor Module.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Current controller output limited",
"pg": 606,
"c": "The condition \"I_act = 0 and Uq_set_1 longer than 16 ms at its limit\" is present and can be caused by the following: - motor not connected or motor contactor open. - no DC link voltage present. - Motor Module defective.",
"r": "- connect the motor or check the motor contactor. - check the DC link voltage (r0070). - check the Motor Module.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Current controller output limited",
"pg": 315,
"c": "The condition \"I_act = 0 and Uq_set_1 longer than 16 ms at its limit\" is present and can be caused by the following: • Motor not connected or motor contac- tor open. • No DC link voltage present. • Motor Module defective.",
"r": "• Connect the motor or check the motor contactor. • Check the DC link voltage. • Check the Motor Module.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: Current controller output limited",
"pg": 703,
"c": "The condition \"I_act = 0 and Uq_set_1 longer than 16 ms at its limit\" is present and can be caused by the following: - motor not connected or motor contactor open. - motor data and motor configuration (star-delta) do not match. - no DC link voltage present. - power unit defective. - the \"flying restart\" function is not activated.",
"r": "- connect the motor or check the motor contactor. - check the motor parameterization and the connection type (star-delta). - check the DC link voltage (r0070). - check the power unit. - activate the \"flying restart\" function (p1200).",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"모터 미연결 또는 모터 접촉기 열림",
"모터 데이터와 결선(성형/델타) 불일치",
"DC링크 전압 없음",
"파워유닛 결함",
"플라잉 리스타트 미설정"
],
"steps": [
"모터 연결과 접촉기를 확인합니다.",
"모터 파라미터와 결선 방식을 확인합니다.",
"r0070으로 DC링크 전압을 확인합니다.",
"플라잉 리스타트 p1200을 검토합니다.",
"반복되면 파워유닛을 점검합니다."
],
"tia": "Startdrive → r0070, 모터 데이터셋, p1200.",
"params": [
"r0070",
"p1200",
"p0640"
],
"detail": 1,
"alt": [
{
"c": "F7410",
"t": "전류제어기 출력 포화",
"en": "Current controller output limited"
}
]
},
{
"id": "drive-f07411",
"cat": "drive",
"type": "fault",
"codes": [
"F07411",
"F7411",
"07411"
],
"title": "드라이브: 여자 전류 형성 실패",
"en": "Drive: Flux setpoint not reached when building up excitation",
"sub": "G120 · S120",
"meaning": "자속 지령에 도달하지 못했습니다. 모터 데이터·결선을 확인합니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "f07411",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 878
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2495
}
],
"per": {
"g120": {
"t": "Drive: Flux setpoint not reached when building up excitation",
"pg": 878,
"c": "When quick magnetizing is configured (p1401.6 = 1) the specified flux setpoint is not reached although 90% of the maximum current is specified. - incorrect motor data. - motor data and motor configuration (star-delta) do not match. - the current limit has been set too low for the motor. - induction motor (encoderless, open-loop controlled) in I2t limiting. - power unit is too small. - the magnetizing time is too short.",
"r": "- correct the motor data. Perform motor data identification and rotating measurement. - check the motor configuration. - correct the current limits (p0640). - reduce the induction motor load. - if necessary, use a larger power unit. - check motor supply cable. - check power unit. - increase p0346.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "cu240be"
},
"s120": {
"t": "Drive: Flux controller output limited",
"pg": 2495,
"c": "The specified flux setpoint cannot be reached, although the set maximum field current is specified (p1603). - incorrect motor data. - motor data and motor configuration (star-delta) do not match. - the current limit has been set too low for the motor (p0640, p0323, p1603). - induction motor (encoderless, open-loop controlled) in I2t limiting. - the Motor Module is too small.",
"r": "- correct the motor data. - check the motor configuration. - correct the current limits (p0640, p0323, p1603). - reduce the induction motor load. - if required, use a larger Motor Module.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f07412",
"cat": "drive",
"type": "fault",
"codes": [
"F07412",
"F7412",
"07412",
"7412"
],
"title": "드라이브: 전류각(정류각) 오류",
"en": "Drive: Commutation angle incorrect (motor model)",
"sub": "S120 · S210 · V90",
"meaning": "모터 모델이 계산한 전류각이 틀렸습니다. 상 순서, 엔코더 조정, 모터 모델 파라미터를 차례로 확인합니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "ENCODER (NONE, OFF2)",
"ack": "IMMEDIATELY",
"models": [
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07412",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2496
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 606
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 315
}
],
"per": {
"s120": {
"t": "Drive: Commutation angle incorrect (motor model)",
"pg": 2496,
"c": "An incorrect commutation angle was detected that can result in a positive coupling in the speed controller. Possible causes: - The phase sequence of the output phases for the motor is incorrect (e.g. the phases are interchanged). - the motor encoder is incorrectly adjusted with respect to the magnet position. - the motor encoder is damaged. - the angular commutation offset is incorrectly set (p0431). - data to calculate the motor model has been incorrectly set (p0356 (motor-stator leakage inductance) and/or p0350 (motor-stator resistance) and/or p0352 (cable resistance). - the changeover speed for the motor model is too low (p1752). The monitoring function only becomes effective above the changeover speed. - pole position identification might have calculated an incorrect value when activated (p1982 = 1). - the motor encoder speed signal is faulted. - the control loop is instable due to incorrect parameterization. Fault value (r0949, interpret decimal): SERVO: 0: The comparison of the pole position angle from the encoder and motor model resulted in an excessively high value (> 80 ° electrical). 1: - VECTOR: 0: The comparison of the pole position angle from the encoder and motor mode",
"r": "- Check the phase sequence for the motor, and if required, correct (wiring, p1820). - if the encoder mounting was changed - re-adjust the encoder. - replace the defective motor encoder. - correctly set the angular commutation offset (p0431). If required, determine using p1990. - correctly set the motor stator resistance, cable resistance and motor-stator leakage inductance (p0350, p0352, p0356). Calculate the cable resistance from the cross-section and length, check the inductance and stator resistance using the motor data sheet, measure the stator resistance, e.g. using a multimeter - and if required, again identify the values using the stationary motor data identification (p1910). - increase the changeover speed for the motor model (p1752). The monitoring is completely de-activated for p1752 > p1082 (maximum speed). - with pole position identification activated (p1982 = 1) check the procedure for pole position identification (p1980) and force a new pole position identification procedure by means of de-selection followed by selection (p1982 = 0 -> 1). Note: For High Dynamic Motors (1FK7xxx-7xxx), for applications with a higher current, if necessary, the monitoring should be disabl",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "ENCODER (NONE, OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Commutation angle incorrect (motor model)",
"pg": 606,
"c": "An incorrect commutation angle was detected that can result in a positive coupling in the speed controller. Possible causes: - the phase sequence of the output phases for the motor is incorrect (e.g. the phases are interchanged). - the motor encoder is incorrectly adjusted with respect to the magnet position. - the motor encoder is damaged. - the angular commutation offset is incorrectly set (p0431). - data to calculate the motor model has been incorrectly set (p0356 (motor-stator leakage inductance) and/or p0350 (motor- stator resistance) and/or p0352 (cable resistance)). - the changeover speed for the motor model is too low (p1752). The monitoring function only becomes effective above the changeover speed. - pole position identification might have calculated an incorrect value when activated (p1982 = 1). - the motor encoder speed signal is faulted. - the control loop is instable due to incorrect parameterization. Fault value (r0949, interpret decimal): SERVO: 0: The comparison of the pole position angle from the encoder and motor model resulted in an excessively high value (p1778[1] > 80 ° electrical). 1: - VECTOR: 0: The comparison of the pole position angle from the encoder and",
"r": "- check the phase sequence for the motor, and if required, correct (wiring, p1820). - if the encoder mounting was changed - re-adjust the encoder. - replace the defective motor encoder. - correctly set the angular commutation offset (p0431). If required, determine using p1990. - correctly set the motor stator resistance, cable resistance and motor-stator leakage inductance (p0350, p0352, p0356). Calculate the cable resistance from the cross-section and length, check the inductance and stator resistance using the motor data sheet, measure the stator resistance, e.g. using a multimeter - and if required, again identify the values using the stationary motor data identification (p1910). - increase the changeover speed for the motor model (p1752). The monitoring is completely deactivated for p1752 > p1082 (maximum speed). - with pole position identification activated (p1982 = 1) check the procedure for pole position identification (p1980) and force a new pole position identification procedure by means of deselection followed by selection (p1982 = 0 -> 1). Note: For High Dynamic Motors (1FK7xxx-7xxx), for applications with a higher current, if necessary, the monitoring should be disabled",
"cls": "Actual position/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Commutation angle incorrect (motor model)",
"pg": 315,
"c": "An incorrect commutation angle was detected that can result in a positive cou- pling in the speed controller. Possible causes: • The motor encoder is incorrectly ad- justed with respect to the magnet po- sition. • The motor encoder is damaged. • Data to calculate the motor model has been incorrectly set. • Pole position identification might have calculated an incorrect value when ac- tivated. • The motor encoder speed signal is faulted. • The control loop is instable due to incorrect parameterization.",
"r": "• If the encoder mounting was changed, re- adjust the encoder. • Replace the defective motor encoder. • Correctly set the motor stator resistance, cable resistance and motor-stator leakage inductance. Calculate the cable resistance from the cross-section and length, check the in- ductance and stator resistance using the motor data sheet, measure the stator re- sistance, e.g. using a multimeter - and if required, again identify the values using the stationary motor data identification. • With pole position identification activated, check the procedure for pole position identification and force a new pole posi- tion identification procedure by means of de-selection followed by selection.",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": [],
"causes": [
"모터 출력 상 순서 불일치",
"엔코더 조정 오차·손상",
"전류각 오프셋(p0431) 오설정",
"모터 모델 파라미터(p0350/p0352/p0356) 오류",
"모터 모델 전환 속도(p1752)가 너무 낮음"
],
"steps": [
"모터 상 순서와 배선(p1820)을 확인합니다.",
"엔코더를 재조정하거나 손상 시 교체합니다.",
"p0431 전류각 오프셋을 확인하고 필요 시 p1990으로 측정합니다.",
"p0350(고정자 저항)·p0352(케이블 저항)·p0356(누설 인덕턴스)을 확인합니다.",
"필요 시 정지형 모터 데이터 식별(p1910)을 다시 수행합니다."
],
"tia": "Startdrive → p0431, p0350, p0356, 모터 데이터 식별.",
"params": [
"p0431",
"p0350",
"p0352",
"p0356",
"p1752"
],
"detail": 1,
"alt": [
{
"c": "F7412",
"t": "전류각(정류각) 오류",
"en": "Commutation angle incorrect (motor model)"
}
]
},
{
"id": "drive-f07452",
"cat": "drive",
"type": "fault",
"codes": [
"F07452",
"F7452",
"07452",
"7452"
],
"title": "드라이브: 추종 오차 초과(Following error)",
"en": "LR: Following error too high",
"sub": "S120 · V90",
"meaning": "위치 설정값과 실제값의 차이(r2563)가 허용치 p2546을 넘었습니다.",
"cls": "Application / technological function faulted (17)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"s120",
"v90"
],
"fam": "drive",
"slug": "f07452",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2510
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 317
}
],
"per": {
"s120": {
"t": "LR: Following error too high",
"pg": 2510,
"c": "The difference between the position setpoint position actual value (following error dynamic model, r2563) is higher than the tolerance (p2546). - the drive torque or accelerating capacity exceeded. - position measuring system fault. - position control sense incorrect. - mechanical system locked. - excessively high traversing velocity or excessively high position reference value (setpoint) differences",
"r": "Check the causes and resolve.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"v90": {
"t": "Following error too high",
"pg": 317,
"c": "The difference between the position set- point and position actual value (following error dynamic model) is greater than the tolerance (p2546). • The value of p2546 is too small. • The gain of position loop is too small. • The drive torque or accelerating capac- ity exceeded. • Position measuring system fault. • Position control sense incorrect. • Mechanical system locked. • Excessively high traversing velocity or excessively high position reference value (setpoint) differences.",
"r": "Check the causes and resolve.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": [],
"causes": [
"토크·가속 능력 초과",
"측정 시스템 결함",
"엔코더 케이블 단선",
"위치 제어 방향(부호) 설정 오류",
"기계적 걸림",
"이송 속도·설정값 차이가 과도"
],
"steps": [
"r2563 현재 추종 오차와 p2546 허용치를 비교합니다.",
"부하 토크와 가속도가 한계를 넘는지 확인합니다.",
"엔코더·케이블과 제어 방향 부호를 확인합니다.",
"기계 걸림을 확인합니다.",
"이송 속도와 설정값 변화율을 낮춰 시험합니다."
],
"tia": "Startdrive → r2563, p2546. TIA Trace로 위치 설정/실제값 동시 기록.",
"params": [
"r2563",
"p2546",
"p2538"
],
"detail": 1,
"alt": [
{
"c": "F7452",
"t": "추종 오차 과대",
"en": "Following error too high"
}
]
},
{
"id": "drive-f07575",
"cat": "drive",
"type": "fault",
"codes": [
"F07575",
"F7575",
"07575",
"7575"
],
"title": "드라이브: 모터 엔코더 준비 안 됨",
"en": "Drive: Motor encoder not ready",
"sub": "S120 · S210 · V90",
"meaning": "모터 엔코더가 준비 상태가 아닙니다. 엔코더 급전·케이블을 확인합니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: OFF2",
"ack": "IMMEDIATELY",
"models": [
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07575",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2537
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 609
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 320
}
],
"per": {
"s120": {
"t": "Drive: Motor encoder not ready",
"pg": 2537,
"c": "The motor encoder signals that it is not ready. - initialization of encoder 1 (motor encoder) was unsuccessful. - the function \"parking encoder\" is active (encoder control word G1_STW.14 = 1). - the encoder interface (Sensor Module) is de-activated (p0145). - the Sensor Module is defective.",
"r": "Evaluate other queued faults via encoder 1.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Motor encoder not ready",
"pg": 609,
"c": "The motor encoder signals that it is not ready. - initialization of encoder 1 (motor encoder) was unsuccessful. - the function \"parking encoder\" is active (encoder control word G1_STW.14 = 1). - the encoder interface (Sensor Module) is deactivated (p0145). - the Sensor Module is defective.",
"r": "Evaluate other queued faults via encoder 1.",
"cls": "Actual position/speed value incorrect or not available (11)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Drive: Motor encoder not ready",
"pg": 320,
"c": "The motor encoder signals that it is not ready. • Initialization of motor encoder was unsuccessful. • The function \"parking encoder\" is ac- tive (encoder control word G1_STW.14 = 1). Cause",
"r": "Evaluate other queued faults via motor en- coder. SINAMICS V90, SIMOTICS S-1FL6 Operating Instructions, 05/2022, A5E37208830-010 Diagnostics 12.2 List of faults and alarms Remedy",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": [],
"alt": [
{
"c": "F7575",
"t": "모터 엔코더 준비 안 됨",
"en": "Drive: Motor encoder not ready"
}
]
},
{
"id": "drive-f07800",
"cat": "drive",
"type": "fault",
"codes": [
"F07800",
"F7800",
"07800",
"7800"
],
"title": "드라이브: 파워유닛 없음",
"en": "Drive: No power unit present",
"sub": "G120C · S120 · V90",
"meaning": "파워유닛 파라미터를 읽을 수 없거나 파워유닛에 파라미터가 없습니다. DRIVE-CLiQ 단선이나 토폴로지 불일치가 흔합니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"v90"
],
"fam": "drive",
"slug": "f07800",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 705
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2549
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 321
}
],
"per": {
"s120": {
"t": "Drive: No power unit present",
"pg": 2549,
"c": "The power unit parameters cannot be read or no parameters are stored in the power unit. It is possible that the DRIVE-CLiQ cable between the Control Unit and power unit is interrupted or defective. Note: This fault also occurs if an incorrect topology was selected in the commissioning software and this parameterization is then downloaded to the Control Unit. See also: r0200 (Power unit code number actual)",
"r": "- carry out a POWER ON (power off/on) for all components. - check the DRIVE-CLiQ cable between the Control Unit and power unit. - Check the power unit and replace if necessary. - check the Control Unit, and if required replace it. - after correcting the topology, the parameters must be again downloaded using the commissioning software.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"v90": {
"t": "Drive: No power unit present",
"pg": 321,
"c": "The power unit parameters cannot be read or no parameters are stored in the power unit.",
"r": "• Carry out a POWER ON (power off/on) for all components. • Change the module.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: No power unit present",
"pg": 705,
"c": "The power unit parameters cannot be read or no parameters are stored in the power unit. Note: This fault also occurs if an incorrect topology was selected in the commissioning software and this parameterization is then downloaded to the Control Unit.",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - check the power unit and replace if necessary. - check the Control Unit, and if required replace it. - after correcting the topology, the parameters must be again downloaded using the commissioning software.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"CU-PM DRIVE-CLiQ 케이블 단선·불량",
"토폴로지를 잘못 선택해 다운로드",
"파워유닛 결함"
],
"steps": [
"전 구성에 POWER ON을 수행합니다.",
"CU와 파워유닛 사이 DRIVE-CLiQ 케이블을 확인합니다.",
"토폴로지를 바로잡은 뒤 파라미터를 다시 다운로드합니다.",
"반복되면 파워유닛·CU 교체를 검토합니다."
],
"tia": "Startdrive → 토폴로지 비교, r0200(파워유닛 코드번호).",
"params": [
"r0200"
],
"detail": 1,
"alt": [
{
"c": "F7800",
"t": "파워유닛 없음",
"en": "Drive: No power unit present"
}
]
},
{
"id": "drive-f07801",
"cat": "drive",
"type": "fault",
"codes": [
"F07801",
"F7801",
"07801",
"7801"
],
"title": "드라이브: 모터 과전류",
"en": "Drive: Motor overcurrent",
"sub": "G120C · S120 · S210 · V90",
"meaning": "모터 허용 한계 전류를 넘었습니다. 전류 제한 설정, 전류 제어기, 모터·케이블 상태를 함께 봅니다.",
"cls": "Motor overload (8)",
"react": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07801",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 706
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2549
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 609
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 321
}
],
"per": {
"s120": {
"t": "Drive: Motor overcurrent",
"pg": 2549,
"c": "The permissible motor limit current was exceeded. - effective current limit set too low. - current controller not correctly set. - motor was braked with an excessively high stall torque correction factor. - U/f operation: Up ramp was set too short or the load is too high. - U/f operation: Short-circuit in the motor cable or ground fault. - U/f operation: Motor current does not match the current of Motor Module. Note: Synchronous motor: Limit current= 1.3 x p0323 Induction motor: Limit current= 1.3 x r0209",
"r": "- check the current limits (p0323, p0640). - check the current controller (p1715, p1717). - reduce the stall torque correction factor (p0326). - increase the up ramp (p1318) or reduce the load. - check the motor and motor cables for short-circuit and ground fault. - check the Motor Module and motor combination.",
"cls": "Motor overload (8)",
"rx": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Motor overcurrent",
"pg": 609,
"c": "The permissible motor limit current was exceeded. - active current limit too low. - current controller not correctly set. - load is too high. - short-circuit in the motor cable or ground fault. - motor current does not match the drive current. Faults and alarms 17.2 List of faults and alarms",
"r": "- reduce the load. - check the motor and motor cables for short-circuit and ground fault. - check the drive and motor combination.",
"cls": "Motor overload (8)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Motor overcurrent",
"pg": 321,
"c": "The permissible motor limit current was exceeded. • Effective current limit set too low. • Current controller not correctly set. • Motor was braked with an excessively high static torque correction factor. • Up ramp was set too short or the load is too high. • Short-circuit in the motor cable or ground fault. • Motor current does not match the current of Motor Module.",
"r": "• Reduce the static torque correction factor. • Increase the up ramp or reduce the load. • Check the motor and motor cables for short-circuit and ground fault. • Check the Motor Module and motor com- bination.",
"cls": "Motor overload (8)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: Motor overcurrent",
"pg": 706,
"c": "The permissible motor limit current was exceeded. - effective current limit set too low. - current controller not correctly set. - U/f operation: Up ramp was set too short or the load is too high. - U/f operation: Short-circuit in the motor cable or ground fault. - U/f operation: Motor current does not match current of power unit. - Switch to rotating motor without flying restart function (p1200). Note: Limit current = 2 x minimum (p0640, 4 x p0305 x p0306) >= 2 x p0305 x p0306",
"r": "- check the current limits (p0640). - U/f control: Check the current limiting controller (p1340 ... p1346). - increase the up ramp (p1120) or reduce the load. - check the motor and motor cables for short-circuit and ground fault. - check the motor for the star-delta configuration and rating plate parameterization. - check the power unit and motor combination. - Choose \"flying restart\" function (p1200) if switched to rotating motor.",
"cls": "Motor overload (8)",
"rx": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"유효 전류 제한(p0640)이 너무 낮게 설정",
"전류 제어기 설정 불량",
"U/f 운전에서 가속 램프가 짧거나 부하가 큼",
"모터 케이블 단락·지락",
"회전 중인 모터로 플라잉 스타트 없이 투입"
],
"steps": [
"p0640 전류 제한을 확인합니다.",
"U/f 운전이면 전류 제한 제어기(p1340~p1346)를 확인합니다.",
"가속 시간 p1120을 늘리거나 부하를 줄입니다.",
"모터·케이블 단락·지락과 성형/델타 결선, 명판 파라미터를 확인합니다.",
"회전 중 투입이면 플라잉 스타트(p1200)를 사용합니다."
],
"tia": "Startdrive → r0068(전류 실제값), p0640, p1340대.",
"params": [
"p0640",
"p1120",
"p1200",
"r0068"
],
"detail": 1,
"alt": [
{
"c": "F7801",
"t": "모터 과전류",
"en": "Motor overcurrent"
}
]
},
{
"id": "drive-f07802",
"cat": "drive",
"type": "fault",
"codes": [
"F07802",
"F7802",
"07802",
"7802"
],
"title": "드라이브: 인피드/파워유닛 준비 안 됨",
"en": "Drive: Infeed or power unit not ready",
"sub": "G120C · S120 · S210 · V90",
"meaning": "내부 투입 명령 후 인피드 또는 드라이브가 준비(ready) 신호를 주지 않습니다. DC링크 전압이 없거나 감시 시간이 짧은 경우가 많습니다.",
"cls": "Infeed faulted (13)",
"react": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07802",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 706
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2550
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 610
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 321
}
],
"per": {
"s120": {
"t": "Drive: Infeed or power unit not ready",
"pg": 2550,
"c": "After an internal power-on command, the infeed or drive does not signal ready. - monitoring time is too short. - DC link voltage is not present. - associated infeed or drive of the signaling component is defective. - supply voltage incorrectly set.",
"r": "- increase the monitoring time (p0857). - ensure that there is a DC link voltage. Check the DC link busbar. Enable the infeed. - replace the associated infeed or drive of the signaling component. - check the line supply voltage setting (p0210). See also: p0857 (Power unit monitoring time)",
"cls": "Infeed faulted (13)",
"rx": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Infeed not ready",
"pg": 610,
"c": "The drive does not signal a ready state after an internal switch-on command. - DC link voltage is not present. - defective drive. - supply voltage incorrectly set.",
"r": "- check the enable signals for the drive. - replace the drive. - check the line supply voltage setting (p0210).",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Infeed or power unit not ready",
"pg": 321,
"c": "After an internal power-on command, the infeed or drive does not signal ready be- cause of one of the following reasons: • Monitoring time is too short. • DC link voltage is not present. • Associated infeed or drive of the sig- naling component is defective. Cause",
"r": "• Ensure that there is a DC link voltage. Check the DC link busbar. Enable the in- feed. • Replace the associated infeed or drive of the signaling component. 319 Remedy",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: Infeed or power unit not ready",
"pg": 706,
"c": "After an internal switch-on command, the infeed or drive does not signal ready. - monitoring time is too short. - DC link voltage is not present. - associated infeed or drive of the signaling component is defective. - supply voltage incorrectly set.",
"r": "- ensure that there is a DC link voltage. Check the DC link busbar. Enable the infeed. - replace the associated infeed or drive of the signaling component. - check the line supply voltage setting (p0210). See also: p0857 (Power unit monitoring time)",
"cls": "Infeed faulted (13)",
"rx": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"감시 시간(p0857)이 너무 짧음",
"DC링크 전압이 없음(인피드 미동작·DC링크 부스바)",
"인피드/파워유닛 결함",
"전원 전압 설정(p0210) 오류"
],
"steps": [
"DC링크 전압(r0070)이 실제로 있는지 확인합니다.",
"DC링크 부스바와 인피드 인에이블 상태를 확인합니다.",
"p0857 감시 시간을 실제 투입 시간에 맞게 조정합니다.",
"인피드·파워유닛 자체 폴트(예: F30027, F30003)가 없는지 확인합니다.",
"p0210 전원 전압 설정을 확인합니다."
],
"tia": "Startdrive → r0070, p0857, r0863(인피드 상태).",
"params": [
"r0070",
"p0857",
"p0210"
],
"detail": 1,
"alt": [
{
"c": "F7802",
"t": "인피드·파워유닛 준비 안 됨",
"en": "Infeed or power unit not ready"
}
]
},
{
"id": "drive-f07806",
"cat": "drive",
"type": "fault",
"codes": [
"F07806",
"F7806",
"07806"
],
"title": "드라이브: 회생 전력 한계 초과",
"en": "Drive: Regenerative power limit exceeded (F3E)",
"sub": "G120",
"meaning": "블록형 PM250/PM260에서 회생 정격 전력(r0206[2])을 10초 이상 초과했습니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2 (IASC/DCBRK)",
"ack": "IMMEDIATELY",
"models": [
"g120"
],
"fam": "drive",
"slug": "f07806",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 882
}
],
"per": {
"g120": {
"t": "Drive: Regenerative power limit exceeded (F3E)",
"pg": 882,
"c": "For blocksize power units, types PM250 and PM260, the regenerative rated power r0206[2] was exceeded for more than 10 s. See also: r0206 (Rated power unit power), p1531 (Power limit regenerative)",
"r": "- increase the down ramp. - reduce the driving load. - use a power unit with a higher regenerative feedback capability. - for vector control, the regenerative power limit in p1531 can be reduced so that the fault is no longer triggered.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2 (IASC/DCBRK)",
"ack": "IMMEDIATELY",
"d": "cu240be"
}
},
"kw": [],
"causes": [
"감속 램프가 짧아 회생 전력이 큼",
"부하가 모터를 계속 돌리는 구동 상태",
"파워유닛 회생 능력 부족"
],
"steps": [
"감속 램프(p1121)를 늘립니다.",
"구동 부하를 줄입니다.",
"회생 능력이 큰 파워유닛을 검토합니다.",
"벡터 제어에서는 p1531 회생 전력 한계를 낮춰 폴트를 피할 수 있습니다."
],
"tia": "Startdrive → r0206, p1531.",
"params": [
"r0206",
"p1531",
"p1121"
],
"detail": 1
},
{
"id": "drive-f07807",
"cat": "drive",
"type": "fault",
"codes": [
"F07807",
"F7807",
"07807"
],
"title": "드라이브: 단락/지락 검출",
"en": "Drive: Short-circuit/ground fault detected",
"sub": "G120C · S120",
"meaning": "모터 측 출력 단자에서 상간 단락 또는 지락이 검출됐습니다. r0949 값으로 어느 상인지 구분됩니다(1: U-V, 2: U-W, 3: V-W, 4: 지락 과전류, 5~7: 모터케이블 U/V/W 단선).",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"react": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07807",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 707
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2551
}
],
"per": {
"s120": {
"t": "Drive: Short-circuit/ground fault detected",
"pg": 2551,
"c": "A phase-phase short-circuit or ground fault was detected at the motor-side output terminals of the converter. Fault value (r0949, interpret decimal): 1: Short-circuit, phases U-V 2: Short-circuit, phases U-W 3: Short-circuit, phases V-W 4: Ground fault with overcurrent 1xxxx: Ground fault with current in phase U detected (xxxx = component of the current in phase V in per mille) 2xxxx: Ground fault with current in phase V detected (xxxx = component of the current in phase U in per mille) Note: Also when interchanging the line and motor cables is identified as a motor-side short circuit. Connecting to a motor that is either not de-energized or partially de-energized is possibly detected as ground fault.",
"r": "- check the motor-side converter connection for a phase-phase short-circuit. - rule-out interchanged line and motor cables. - check for a ground fault. For a ground fault: - do not enable the pulses when connecting to a rotating motor without the \"Flying restart\" function activated (p1200). - increase the de-energization time (p0347). - If required, deactivate the monitoring (p1901).",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"rx": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Short-circuit/ground fault detected",
"pg": 707,
"c": "A phase-phase short-circuit or ground fault was detected at the motor-side output terminals of the converter. Fault value (r0949, interpret decimal): 1: Short-circuit, phase UV. 2: Short-circuit, phase UW. 3: Short-circuit, phase VW. 4: Ground fault with overcurrent. 5: Motor cable phase U interrupted 6: Motor cable phase V interrupted 7: Motor cable phase W interrupted 8: Short-circuit with hardware shutdown 1yxxx: Ground fault with current in phase U detected (y = pulse number, xxxx = component of the current in phase V in per mille). 2yxxx: Ground fault with current in phase V detected (y = pulse number, xxxx = component of the current in phase U in per mille). Note: Also when interchanging the line and motor cables is identified as a motor-side short circuit. The ground fault test only functions when the motor is stationary. Connecting to a motor that is either not de-energized or partially de-energized is possibly detected as ground fault.",
"r": "- check the motor-side converter connection for a phase-phase short-circuit. - rule-out interchanged line and motor cables. - check for a ground fault. - check the motor cable connections For a ground fault the following applies: - do not enable the pulses when connecting to a rotating motor without the \"Flying restart\" function activated (p1200). - increase the de-energization time (p0347). - increase pulse cancellation delay time (p1228) to ensure standstill. - if required, deactivate the monitoring (p1901).",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"rx": "OFF2 (NONE)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"모터 케이블 상간 단락",
"전원 케이블과 모터 케이블 뒤바뀜",
"모터·케이블 지락",
"단자 접속 불량"
],
"steps": [
"r0949로 어느 상·어떤 유형인지 확인합니다.",
"전원 케이블과 모터 케이블이 바뀌지 않았는지 확인합니다.",
"모터 측 단자와 케이블 접속을 확인합니다.",
"지락이면 회전 중 투입 시 플라잉 스타트(p1200) 사용 여부를 확인합니다.",
"필요 시 방전 시간(p0347)·펄스 차단 지연(p1228)을 늘립니다."
],
"tia": "Startdrive → r0949, 모터·케이블 절연 측정.",
"params": [
"r0949",
"p1200",
"p0347",
"p1228"
],
"detail": 1
},
{
"id": "drive-f07810",
"cat": "drive",
"type": "fault",
"codes": [
"F07810",
"F7810",
"07810"
],
"title": "드라이브: 파워유닛 EEPROM 정격 없음",
"en": "Drive: Power unit EEPROM without rated data",
"sub": "G120C · S120",
"meaning": "파워유닛 EEPROM에 정격 데이터가 없습니다. 전원 재투입 후 반복되면 교체를 검토합니다.",
"cls": "Hardware/software error (1)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07810",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 707
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2552
}
],
"per": {
"s120": {
"t": "Drive: Power unit EEPROM without rated data",
"pg": 2552,
"c": "No rated data are stored in the power unit EEPROM. See also: p0205, r0206, p0206, r0207, p0207, r0208, p0208, r0209, p0209",
"r": "Replace the power unit or inform Siemens Customer Service.",
"cls": "Hardware / software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Power unit EEPROM without rated data",
"pg": 707,
"c": "No rated data are stored in the power unit EEPROM. See also: p0205 (Power unit application), r0206 (Rated power unit power), r0207 (Rated power unit current), r0208 (Rated power unit line supply voltage), r0209 (Power unit maximum current)",
"r": "Replace the power unit or inform Siemens Customer Service.",
"cls": "Hardware/software error (1)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07860",
"cat": "drive",
"type": "fault",
"codes": [
"F07860",
"F7860",
"07860"
],
"title": "외부 고장 1",
"en": "External fault 1",
"sub": "G120C · S120 · S210",
"meaning": "디지털 입력 등 외부 신호로 발생시킨 고장 1입니다(p2106 등).",
"cls": "External measured value / signal state outside the permissible range (16)",
"react": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY (POWER ON)",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "drive",
"slug": "f07860",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 707
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2556
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 610
}
],
"per": {
"s120": {
"t": "External fault 1",
"pg": 2556,
"c": "The condition for \"External fault 1\" is satisfied. Note: The \"External fault 1\" is initiated by a 1/0 edge via binector input p2106. See also: p2106 (External fault 1)",
"r": "- eliminate the causes of this fault. - acknowledge fault.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "Infeed: OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"s210": {
"t": "External braking resistor signals overtemperature",
"pg": 610,
"c": "The temperature monitoring of the external braking resistor, connected via digital input 4 (DI 4, X130/2.6), responded. Note: This signal is triggered for a 1/0 edge at digital input 4.",
"r": "- Check the dimensioning of the external braking resistor for the application. - Check the external braking resistor and temperature monitoring. - Check the temperature monitoring connection (X130/2.6).",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "External fault 1",
"pg": 707,
"c": "The condition for \"External fault 1\" is satisfied. Note: The \"External fault 1\" is initiated by a 1/0 edge via binector input p2106. See also: p2106 (External fault 1)",
"r": "- eliminate the causes of this fault. - acknowledge fault.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07861",
"cat": "drive",
"type": "fault",
"codes": [
"F07861",
"F7861",
"07861"
],
"title": "외부 고장 2",
"en": "External fault 2",
"sub": "G120 · S120",
"meaning": "외부 신호로 발생시킨 고장 2입니다.",
"cls": "External measured value / signal state outside the permissible range (16)",
"react": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY (POWER ON)",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "f07861",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 883
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2556
}
],
"per": {
"g120": {
"t": "External fault 2",
"pg": 883,
"c": "The condition for \"External fault 2\" is satisfied. Note: The \"External fault 2\" is initiated by a 1/0 edge via binector input p2107. See also: p2107 (External fault 2)",
"r": "- eliminate the causes of this fault. - acknowledge fault.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "cu240be"
},
"s120": {
"t": "External fault 2",
"pg": 2556,
"c": "The condition for \"External fault 2\" is satisfied. Note: The \"External fault 2\" is initiated by a 1/0 edge via binector input p2107. See also: p2107 (External fault 2)",
"r": "- eliminate the causes of this fault. - acknowledge fault.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "Infeed: OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f07862",
"cat": "drive",
"type": "fault",
"codes": [
"F07862",
"F7862",
"07862"
],
"title": "외부 고장 3",
"en": "External fault 3",
"sub": "G120 · S120",
"meaning": "외부 신호로 발생시킨 고장 3입니다.",
"cls": "External measured value / signal state outside the permissible range (16)",
"react": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY (POWER ON)",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "f07862",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 884
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2557
}
],
"per": {
"g120": {
"t": "External fault 3",
"pg": 884,
"c": "The condition for \"External fault 3\" is satisfied. Note: The \"External fault 3\" is initiated by a 1/0 edge via the following parameters. - AND logic operation, binector input p2108, p3111, p3112. - switch-on delay p3110. See also: p2108 (External fault 3), p3110 (External fault 3 switch-on delay), p3111 (External fault 3 enable), p3112 (External fault 3 enable negated)",
"r": "- eliminate the causes of this fault. - acknowledge fault.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "cu240be"
},
"s120": {
"t": "External fault 3",
"pg": 2557,
"c": "The condition for \"External fault 3\" is satisfied. Note: The \"External fault 3\" is initiated by a 1/0 edge via the following parameters. - AND logic operation, binector input p2108, p3111, p3112. - switch-on delay p3110. See also: p2108, p3110, p3111, p3112",
"r": "- eliminate the causes of this fault. - acknowledge fault.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "Infeed: OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f07900",
"cat": "drive",
"type": "fault",
"codes": [
"F07900",
"F7900",
"07900",
"7900"
],
"title": "드라이브: 모터 걸림(블록)",
"en": "Drive: Motor blocked",
"sub": "G120C · S120 · S210 · V90",
"meaning": "모터가 p2177 시간 동안 토크 한계에서 p2175 속도 임계값 아래에 머물렀습니다. 속도 실제값이 진동해 제어기 출력이 계속 한계에 닿아도 같은 감지가 됩니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF2 (NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07900",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 709
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2558
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 610
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 322
}
],
"per": {
"s120": {
"t": "Drive: Motor blocked/speed controller at its limit",
"pg": 2558,
"c": "Motor has been operating at the torque limit longer than the time specified in p2177 and below the speed threshold in p2175. This signal can also be initiated if the speed actual value is oscillating and the speed controller output repeatedly goes to its limit. See also: p2175, p2177",
"r": "- check that the motor can freely move. - check the effective torque limits (r1538, r1539). - check the parameter, message \"Motor blocked\" and if required, correct (p2175, p2177). - check the inversion of the actual value (p0410). - check the motor encoder connection. - check the encoder pulse number (p0408). - for SERVO with encoderless operation and motors with low power ratings (< 300 W), increase the pulse frequency (p1800). - after de-selecting the \"Basic positioner\" (EPOS) function mode, check the motoring (p1528) and regenerative (p1529) torque limit and modify again.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Motor blocked/speed controller at its limit",
"pg": 610,
"c": "The motor operates longer than 0.2 seconds at the torque limit and below the speed threshold in p2175. This signal can also be initiated if the speed actual value is oscillating and the speed controller output repeatedly goes to its limit. See also: p2175 (Motor blocked speed threshold)",
"r": "- check that the motor can freely move. - check the effective torque limit (r1538, r1539). - check the parameter of the \"Motor blocked\" signal and possibly correct (p2175). Faults and alarms 17.2 List of faults and alarms",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Motor blocked/speed controller at its limit",
"pg": 322,
"c": "The servo motor has been operating at the torque limit longer than 1s and below the speed threshold of 120 rpm. This signal can also be initiated if the speed actual value is oscillating and the speed controller output repeatedly goes to its limit.",
"r": "• Check whether the servo motor can rotate freely or not. • Check the torque limit. • Check the inversion of the actual value. • Check the motor encoder connection. • Check the encoder pulse number.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: Motor blocked",
"pg": 709,
"c": "Motor has been operating at the torque limit at a low speed for a longer period of time and below the set speed threshold. This signal can also be triggered if the speed is oscillating and the speed controller output repeatedly goes to its limit. It may also be the case that thermal monitoring of the power unit reduces the current limit (see p0290), thereby causing the motor to decelerate.",
"r": "- check that the motor can freely move. - check the effective torque limit (r1538, r1539). - check the direction of rotation enable signals for a flying restart of the motor (p1110, p1111). - for U/f control: check the current limits and acceleration times (p0640, p1120).",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"기계적 걸림·충돌·브레이크 미해제",
"토크 한계(r1538/r1539)가 낮게 설정",
"p2175/p2177 감시값이 현장과 불일치",
"엔코더 실제값 반전(p0410) 또는 엔코더 연결 불량"
],
"steps": [
"축이 손으로 돌아가는지, 브레이크가 풀리는지 확인합니다.",
"r1538/r1539 유효 토크 한계를 확인합니다.",
"p2175/p2177을 공정에 맞게 조정합니다.",
"p0410 실제값 반전과 엔코더 연결·펄스 수를 확인합니다.",
"U/f 운전이면 전류 제한과 가속 시간(p0640, p1120)을 확인합니다."
],
"tia": "Startdrive → r1538, r1539, p2175, p2177. TIA Trace로 토크 실제값 기록.",
"params": [
"p2175",
"p2177",
"r1538",
"r1539",
"p0410"
],
"detail": 1,
"alt": [
{
"c": "F7900",
"t": "모터 걸림/속도제어기 한계",
"en": "Motor blocked/speed controller at its limit"
}
]
},
{
"id": "drive-f07901",
"cat": "drive",
"type": "fault",
"codes": [
"F07901",
"F7901",
"07901",
"7901"
],
"title": "드라이브: 모터 과속",
"en": "Drive: Motor overspeed",
"sub": "G120C · S120 · S210 · V90",
"meaning": "최대 허용 속도를 넘었습니다. 최대 허용 속도는 최소(p1082, p1085) + p2162(히스테리시스)로 정해집니다. 엔코더 극성 반전이나 설정값 이상으로도 자주 발생합니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF2 (IASC/DCBRK)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "drive",
"slug": "f07901",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 709
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2559
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 611
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 322
}
],
"per": {
"s120": {
"t": "Drive: Motor overspeed",
"pg": 2559,
"c": "The maximum permissible speed was either positively or negatively exceeded. The maximum permissible positive speed is formed as follows: Minimum (p1082, CI: p1085) + p2162 The maximum permissible negative speed is formed as follows: Maximum (-p1082, CI: 1088) - p2162",
"r": "The following applies for a positive direction of rotation: - check r1084 and if required, correct p1082, CI:p1085 and p2162. The following applies for a negative direction of rotation: - check r1087 and if required, correct p1082, CI:p1088 and p2162.",
"cls": "Application / technological function faulted (17)",
"rx": "Servo: OFF2 (IASC/DCBRK)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: Motor overspeed",
"pg": 611,
"c": "The maximum permissible speed was either positively or negatively exceeded (p1082).",
"r": "- check the speed controller. - check the maximum speed (p1082).",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Motor overspeed",
"pg": 322,
"c": "The maximum permissible speed has been exceeded.",
"r": "• Check and correct the maximum speed (p1082). • Check if there are any peaks of actual speed. If the value of the peak is especially large, contact the hotline.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Drive: Motor overspeed",
"pg": 709,
"c": "The maximum permissible speed was either positively or negatively exceeded. The maximum permissible positive speed is formed as follows: Minimum (p1082) The maximum permissible negative speed is formed as follows: Maximum (-p1082)",
"r": "The following applies for a positive direction of rotation: - check r1084 and if required, correct p1082. The following applies for a negative direction of rotation: - check r1087 and if required, correct p1082. Activate precontrol of the speed limiting controller (bit 7 = 1). Increase the hysteresis for the overspeed signal. This upper limit is dependent upon the maximum motor speed p0322 and the maximum speed p1082 of the setpoint channel.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2 (IASC/DCBRK)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"p1082 최대 속도가 실제 기계에 비해 낮음",
"속도 설정값(스케일링) 과대 또는 상위 제어 설정 오류",
"엔코더 실제값 극성 반전",
"속도 제한 제어기(p2162) 히스테리시스 부족",
"가속 중 오버슈트"
],
"steps": [
"r1084(최대 허용 속도)와 r0061(실제 속도)을 확인합니다.",
"양방향에서 발생하면 p1082와 p2162를 실제 값에 맞게 조정합니다.",
"엔코더 극성(p0410)과 엔코더 결선을 확인합니다.",
"상위 PLC의 속도 설정값 스케일(오버플로)을 확인합니다.",
"속도 제한 제어기 예비제어를 활성화하고 히스테리시스를 늘립니다."
],
"tia": "Startdrive → r1084, r1087, p1082, p2162. TIA Trace로 속도 설정/실제값 동시 기록.",
"params": [
"p1082",
"p2162",
"r1084",
"r0061",
"p0410"
],
"detail": 1,
"alt": [
{
"c": "F7901",
"t": "모터 과속",
"en": "Motor overspeed"
}
]
},
{
"id": "drive-f07902",
"cat": "drive",
"type": "fault",
"codes": [
"F07902",
"F7902",
"07902"
],
"title": "드라이브: 모터 실속(스톨)",
"en": "Drive: Motor stalled",
"sub": "G120C · S120",
"meaning": "모터가 p2178로 설정한 시간보다 오래 실속(stall) 상태로 판정됐습니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07902",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 709
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2560
}
],
"per": {
"s120": {
"t": "Drive: Motor stalled",
"pg": 2560,
"c": "The system has identified that the motor has stalled for a time longer than is set in p2178. Fault value (r0949, interpret decimal): 1: Stall detection using r1408.11 (p1744, p0492). 2: Stall detection using r1408.12 (p1745) or via the flux difference (r0083 ... r0084). 3: Stall detection using r0056.11 (only for separately excited synchronous motors). See also: p1744 (Motor model speed threshold stall detection), p2178 (Motor stalled delay time)",
"r": "For closed-loop speed and torque control with speed encoder, the following applies: - check the speed signal (interrupted cable, polarity, pulse number, broken encoder shaft). - check the speed encoder, if another speed encoder was selected using the data set changeover. This must be connected to the same motor that is controlled for the data set changeover. If there is no fault, then the fault tolerance (p1744 and p0492) can be increased. For closed-loop speed and torque control without speed encoder, the following applies: - check whether the drive in the open-loop controlled mode (r1750.0) stalls under load. If yes, then increase the current setpoint using p1610. - check whether the drive stalls due to the load if the speed setpoint is still zero. If yes, then increase the current setpoint using p1610. - if the motor excitation (magnetizing) time (r0346) was significantly reduced, then it should be increased again. - check the current limits (p0640, r0067). If the current limits are too low, then the drive cannot be magnetized. - check the current controller (p1715, p1717) and the speed adaptation controller (p1764, p1767). If the dynamic response was significantly reduced, then",
"cls": "Application / technological function faulted (17)",
"rx": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Motor stalled",
"pg": 709,
"c": "The system has identified that the motor has stalled for a time longer than is set. Fault value (r0949, interpret decimal): 1: Reserved. 2: Stall detection using r1408.12 (p1745) or via (r0084 ... r0083).",
"r": "Steps should always be taken to ensure that both motor data identification and the rotating measurement were (if possible) carried out (see p1900, r3925). - Check whether the drive is in the open-loop speed control operating range (see p1755), or if the speed setpoint is still zero, whether the load alone caused the drive to stall. If yes, increase ramp-up time p1120, increase ramp-down time p1121 and increase current setpoint via p1610, p1611. - If the excitation time (p0346) of the induction motor was significantly reduced and the drive stalls when it is switched on and immediately run, then p0346 should be increased again. - check whether the motor cables are disconnected (see A07929). If there is no fault, then the fault tolerance can be increased (p1745). - check the current limits (p0640, r0067, r0289). If the current limits are too low, then the drive cannot be magnetized. - If the fault occurs with fault value 2 when the motor accelerates very quickly to the field weakening range, the deviation between the flux setpoint and flux actual value can be reduced and, in turn, the message prevented, by reducing p1553.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"속도 실제값 신호 이상(단선·극성·펄스 수·엔코더 축 손상)",
"부하 과대·기계 걸림",
"실속 감지 임계(p1744, p0492)가 현장과 불일치",
"센서리스 운전에서 자속 편차"
],
"steps": [
"엔코더 신호(단선·극성·펄스 수)와 축 연결을 확인합니다.",
"부하와 기계 걸림을 확인합니다.",
"p1744·p0492 실속 임계와 p2178 지연을 실제 공정에 맞게 조정합니다.",
"데이터셋 전환으로 다른 엔코더가 선택되지 않았는지 확인합니다."
],
"tia": "Startdrive → r0949(감지 방식), p1744, p2178.",
"params": [
"p1744",
"p0492",
"p2178",
"r0949"
],
"detail": 1
},
{
"id": "drive-f07923",
"cat": "drive",
"type": "fault",
"codes": [
"F07923",
"F7923",
"07923"
],
"title": "드라이브: 토크/속도 너무 낮음",
"en": "Drive: Torque/speed too low",
"sub": "G120 · S120",
"meaning": "토크가 토크/속도 감시 범위보다 낮습니다(부하 이탈·벨트 끊김 등).",
"cls": "Application/technological function faulted (17)",
"react": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "f07923",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 888
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2567
}
],
"per": {
"g120": {
"t": "Drive: Torque/speed too low",
"pg": 888,
"c": "For p2193 = 1: The torque deviates from the torque/speed envelope characteristic (too low). For p2193 = 2: The speed signal from the external encoder (refer to p3230) deviates from the speed (r2169) (too low).",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "cu240be"
},
"s120": {
"t": "Drive: Torque/speed too low",
"pg": 2567,
"c": "The torque deviates from the torque/speed envelope characteristic (too low).",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": [],
"causes": [
"모터-부하 연결 이탈",
"감시 범위 설정이 공정과 불일치"
],
"steps": [
"모터와 부하의 연결(커플링·벨트)을 확인합니다.",
"부하에 맞게 감시간격을 조정합니다."
],
"tia": "Startdrive → 토크 감시 파라미터, r0080(토크 실제값).",
"params": [
"r0080"
],
"detail": 1
},
{
"id": "drive-f07924",
"cat": "drive",
"type": "fault",
"codes": [
"F07924",
"F7924",
"07924"
],
"title": "드라이브: 토크/속도 너무 높음",
"en": "Drive: Torque/speed too high",
"sub": "G120 · S120",
"meaning": "감시 범위보다 토크·속도가 높습니다. 과부하·기계 간섭을 확인합니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "f07924",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 888
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2567
}
],
"per": {
"g120": {
"t": "Drive: Torque/speed too high",
"pg": 888,
"c": "For p2193 = 1: The torque deviates from the torque/speed envelope characteristic (too high). For p2193 = 2: The speed signal from the external encoder (refer to p3230) deviates from the speed (r2169) (too high).",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "cu240be"
},
"s120": {
"t": "Drive: Torque/speed too high",
"pg": 2567,
"c": "The torque deviates from the torque/speed envelope characteristic (too high).",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f07925",
"cat": "drive",
"type": "fault",
"codes": [
"F07925",
"F7925",
"07925"
],
"title": "드라이브: 토크/속도 허용범위 이탈",
"en": "Drive: Torque/speed out of tolerance",
"sub": "G120 · S120",
"meaning": "토크·속도가 설정 허용창을 벗어났습니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120",
"s120"
],
"fam": "drive",
"slug": "f07925",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 888
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2567
}
],
"per": {
"g120": {
"t": "Drive: Torque/speed out of tolerance",
"pg": 888,
"c": "For p2193 = 1: The torque deviates from the torque/speed envelope characteristic. For p2193 = 2: The speed signal from the external encoder (refer to p3230) deviates from the speed (r2169).",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "cu240be"
},
"s120": {
"t": "Drive: Torque/speed out of tolerance",
"pg": 2567,
"c": "The torque deviates from the torque/speed envelope characteristic.",
"r": "- check the connection between the motor and load. - adapt the parameterization corresponding to the load.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f07936",
"cat": "drive",
"type": "fault",
"codes": [
"F07936",
"F7936",
"07936"
],
"title": "드라이브: 부하 이탈(로드 페일)",
"en": "Drive: load failure",
"sub": "G120",
"meaning": "부하 감시(load monitoring)가 부하 이탈을 검출했습니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120"
],
"fam": "drive",
"slug": "f07936",
"src": [
{
"t": "SINAMICS G120 CU240B-2/CU240E-2 List Manual (09/2020, A5E33839529)",
"u": "https://cache.industry.siemens.com/dl/files/301/109782301/att_1033819/v1/G120_CU240BE-2_List_Manual_0920_en_US.pdf",
"pg": 889
}
],
"per": {
"g120": {
"t": "Drive: load failure",
"pg": 889,
"c": "The load monitoring has detected a load failure.",
"r": "- check the sensor. - if necessary, deactivate the load monitoring (p2193). See also: p2193 (Load monitoring configuration), p3232 (Load monitoring failure detection)",
"cls": "Application/technological function faulted (17)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "cu240be"
}
},
"kw": [],
"causes": [
"부하(이송물·펌프·팬) 이탈 또는 파손",
"감시 민감도 설정이 공정과 불일치"
],
"steps": [
"구동계 연결과 이송물을 확인합니다.",
"필요 시 부하 감시를 조정하거나 끕니다(p2193)."
],
"tia": "Startdrive → p2193, p3232.",
"params": [
"p2193",
"p3232"
],
"detail": 1
},
{
"id": "drive-f07950",
"cat": "drive",
"type": "fault",
"codes": [
"F07950",
"F7950",
"07950"
],
"title": "모터 파라미터 오류",
"en": "Motor parameter incorrect",
"sub": "G120C · S120",
"meaning": "모터 파라미터가 잘못 입력되었거나 커미셔닝을 완료할 수 없는 상태입니다. r0949에 관련 파라미터 번호가 남습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07950",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 711
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2574
}
],
"per": {
"s120": {
"t": "Drive: Incorrect motor parameter",
"pg": 2574,
"c": "- the motor parameters were incorrectly entered while commissioning (e.g. p0300 = 0, no motor) - The braking resistor (p6811) has still not been parameterized - commissioning cannot be completed. Fault value (r0949, interpret decimal): Parameter number involved. 300 (CU250S-2): For this control mode, the motor type is not supported. 307: The following motor parameters could be incorrect: p0304, p0305, p0307, p0308, p0309 See also: p0300, p0301, p0304, p0305, p0307, p0310, p0311, p0314, p0315, p0316, p0320, p0322, p0323",
"r": "Compare the motor data with the rating plate data and if required, correct. Re fault value = 300 (CU250S-2): Operate a motor type supported by the selected control mode.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Motor parameter incorrect",
"pg": 711,
"c": "The motor parameters were incorrectly entered while commissioning (e.g. p0300 = 0, no motor) Fault value (r0949, interpret decimal): Parameter number involved. See also: p0300, p0301, p0304, p0305, p0307, p0310, p0311, p0314, p0316, p0320, p0322, p0323",
"r": "Compare the motor data with the rating plate data and if required, correct.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"모터 형식 미설정(p0300 = 0)",
"모터 정격 데이터 오입력(p0304, p0305, p0307~p0309)",
"제동저항 정격 미설정(p6811)",
"선택한 제어 방식에서 지원하지 않는 모터 형식"
],
"steps": [
"r0949 파라미터 번호를 확인합니다.",
"모터 명판과 p0304~p0311 값을 1:1로 대조합니다.",
"제동저항을 쓴다면 p6811을 설정합니다.",
"지원하지 않는 모터 형식이면 제어 방식을 다시 선택합니다."
],
"tia": "Startdrive → 모터 데이터 화면, r0949.",
"params": [
"p0300",
"p0304",
"p0305",
"p0307",
"r0949"
],
"detail": 1
},
{
"id": "drive-f07967",
"cat": "drive",
"type": "fault",
"codes": [
"F07967",
"F7967",
"07967"
],
"title": "드라이브: 극 위치 확인 오류",
"en": "Drive: Incorrect pole position identification",
"sub": "G120C · S120",
"meaning": "극 위치 탐색 결과가 유효하지 않습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07967",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 713
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2577
}
],
"per": {
"s120": {
"t": "Drive: Automatic encoder adjustment/pole position identification incorrect",
"pg": 2577,
"c": "A fault has occurred during the automatic encoder adjustment or the pole position identification. Only for internal Siemens troubleshooting.",
"r": "Carry out a POWER ON.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Incorrect pole position identification",
"pg": 713,
"c": "A fault has occurred during the pole position identification routine. Only for internal Siemens troubleshooting.",
"r": "Carry out a POWER ON.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07984",
"cat": "drive",
"type": "fault",
"codes": [
"F07984",
"F7984",
"07984"
],
"title": "드라이브: 관성 최적화 결과 이상",
"en": "Drive: Speed controller optimization, moment of inertia",
"sub": "G120C · S120",
"meaning": "속도제어기 최적화(관성 측정) 결과가 허용 범위를 벗어났습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07984",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 716
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2584
}
],
"per": {
"s120": {
"t": "Drive: Speed controller optimization, moment of inertia",
"pg": 2584,
"c": "A fault has occurred while identifying the moment of inertia. Fault value (r0949, interpret decimal): 1: The speed did not reach a steady-state condition. 2: The speed setpoint was not able to be approached as the minimum limiting is active. 3. The speed setpoint was not able to be approached as the suppression (skip) bandwidth is active. 4. The speed setpoint was not able to be approached as the maximum limiting is active. 5: It is not possible to increase the speed by 10% as the minimum limiting is active. 6: It is not possible to increase the speed by 10% as the suppression (skip) bandwidth is active. 7: It is not possible to increase the speed by 10% as the maximum limiting is active. 8: The torque difference after the speed setpoint step is too low in order to be able to still reliably identify the moment of inertia. 9: Too few data to be able to reliably identify the moment of inertia. 10: After the setpoint step, the speed either changed too little or in the incorrect direction. 11: The identified moment of inertia is not plausible.",
"r": "For fault value = 1: - check the motor parameters (rating plate data). After the change: Calculate p0340 = 3. - check the moment of inertia (p0341, p0342). After the change: Calculate p0340 = 3. - carry out a motor data identification routine (p1910). - if required, reduce the dynamic factor (p1967 < 25 %). Re fault value = 2, 5: - adapt the speed setpoint (p1965) or adapt the minimum limit (p1080). Re fault value = 3, 6: - adapt the speed setpoint (p1965) or suppression (skip) bandwidths (p1091 ... p1094, p1101). Re fault value = 4, 7: - adapt the speed setpoint (p1965) or maximum limit (p1082, p1083 and p1086). For fault value = 8: - the total drive moment of inertia is far higher than that of the motor (refer to p0341, p0342). De-select rotating measurement (p1960), enter the moment of inertia p0342, re-calculate the speed controller p0340 = 4 and repeat the measurement. For fault value = 9: - check the moment of inertia (p0341, p0342). After the change, re-calculate (p0340 = 3 or 4). For fault value = 10: - check the moment of inertia (p0341, p0342). After the change: Calculate p0340 = 3. Note: The moment of inertia identification routine can be disabled using p1959.2. See also",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Speed controller optimization, moment of inertia",
"pg": 716,
"c": "A fault has occurred while identifying the moment of inertia. Fault value (r0949, interpret decimal): 1: The speed did not reach a steady-state condition. 2: The speed setpoint was not able to be approached as the minimum limiting is active. 3. The speed setpoint was not able to be approached as the suppression (skip) bandwidth is active. 4. The speed setpoint was not able to be approached as the maximum limiting is active. 5: It is not possible to increase the speed by 10% as the minimum limiting is active. 6: It is not possible to increase the speed by 10% as the suppression (skip) bandwidth is active. 7: It is not possible to increase the speed by 10% as the maximum limiting is active. 8: The torque difference after the speed setpoint step is too low in order to be able to still reliably identify the moment of inertia. 9: Too few data to be able to reliably identify the moment of inertia. 10: After the setpoint step, the speed either changed too little or in the incorrect direction. 11: The identified moment of inertia is not plausible. The measured moment of inertia is less than the 0.1x or greater than 500x the preset moment of inertia of the motor p0341.",
"r": "For fault value = 1: - check the motor parameters (rating plate data). After the change: Calculate p0340 = 3. - check the moment of inertia (p0341, p0342). After the change: Calculate p0340 = 3. - carry out a motor data identification routine (p1910). - if required, reduce the dynamic factor (p1967 < 25 %). For fault value = 2, 5: - adapt the speed setpoint (p1965) or adapt the minimum limit (p1080). For fault value = 3, 6: - adapt the speed setpoint (p1965) or suppression (skip) bandwidths (p1091 ... p1094, p1101). For fault value = 4, 7: - adapt the speed setpoint (p1965) or maximum limit (p1082, p1083 and p1086). For fault value = 8: - the total drive moment of inertia is far higher than that of the motor (refer to p0341, p0342). De-select rotating measurement (p1960), enter the moment of inertia p0342, re-calculate the speed controller p0340 = 4 and repeat the measurement. For fault value = 9: - check the moment of inertia (p0341, p0342). After the change, re-calculate (p0340 = 3 or 4). For fault value = 10: - check the moment of inertia (p0341, p0342). After the change: Calculate p0340 = 3. For fault value = 11: - reduce the moment of inertia of the motor p0341 (e.g. factor of",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07985",
"cat": "drive",
"type": "fault",
"codes": [
"F07985",
"F7985",
"07985"
],
"title": "드라이브: 속도제어기 최적화(진동) 오류",
"en": "Drive: Speed controller optimization (oscillation test)",
"sub": "G120C · S120",
"meaning": "진동 시험 기반 최적화가 실패했습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07985",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 717
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2585
}
],
"per": {
"s120": {
"t": "Drive: Speed controller optimization (oscillation test)",
"pg": 2585,
"c": "A fault has occurred during the vibration test. Fault value (r0949, interpret decimal): 1: The speed did not reach a steady-state condition. 2: The speed setpoint was not able to be approached as the minimum limiting is active. 3: The speed setpoint was not able to be approached as the suppression (skip) bandwidth is active. 4: The speed setpoint was not able to be approached as the maximum limiting is active. 5: Torque limits too low for a torque step. 6: No suitable speed controller setting was found.",
"r": "For fault value = 1: - check the motor parameters (rating plate data). After the change: Calculate p0340 = 3. - check the moment of inertia (p0341, p0342). After the change: Calculate p0340 = 3. - carry out a motor data identification routine (p1910). - if required, reduce the dynamic factor (p1967 < 25 %). For fault value = 2: - adapt the speed setpoint (p1965) or adapt the minimum limit (p1080). For fault value = 3: - adapt the speed setpoint (p1965) or suppression (skip) bandwidths (p1091 ... p1094, p1101). For fault value = 4: - adapt the speed setpoint (p1965) or maximum limit (p1082, p1083 and p1086). For fault value = 5: - increase the torque limits (e.g. p1520, p1521). For fault value = 6: - reduce the dynamic factor (p1967). - disable the vibration test (p1959.4 = 0) and repeat the rotating measurement. See also: p1959",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Speed controller optimization (oscillation test)",
"pg": 717,
"c": "A fault has occurred during the vibration test. Fault value (r0949, interpret decimal): 1: The speed did not reach a steady-state condition. 2: The speed setpoint was not able to be approached as the minimum limiting is active. 3: The speed setpoint was not able to be approached as the suppression (skip) bandwidth is active. 4: The speed setpoint was not able to be approached as the maximum limiting is active. 5: Torque limits too low for a torque step. 6: No suitable speed controller setting was found.",
"r": "For fault value = 1: - check the motor parameters (rating plate data). After the change: Calculate p0340 = 3. - check the moment of inertia (p0341, p0342). After the change: Calculate p0340 = 3. - carry out a motor data identification routine (p1910). - if required, reduce the dynamic factor (p1967 < 25 %). For fault value = 2: - adapt the speed setpoint (p1965) or adapt the minimum limit (p1080). For fault value = 3: - adapt the speed setpoint (p1965) or suppression (skip) bandwidths (p1091 ... p1092, p1101). For fault value = 4: - adapt the speed setpoint (p1965) or maximum limit (p1082, p1083 and p1086). For fault value = 5: - increase the torque limits (e.g. p1520, p1521). For fault value = 6: - reduce the dynamic factor (p1967). - disable the vibration test (p1959.4 = 0) and repeat the rotating measurement. See also: p1959 (Rotating measurement configuration)",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f07990",
"cat": "drive",
"type": "fault",
"codes": [
"F07990",
"F7990",
"07990"
],
"title": "드라이브: 모터 데이터 식별 오류",
"en": "Drive: Incorrect motor data identification",
"sub": "G120C · S120",
"meaning": "모터 데이터 식별(자동 측정)이 실패했습니다. 결선·정격을 확인합니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "drive",
"slug": "f07990",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 718
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2587
}
],
"per": {
"s120": {
"t": "Drive: Incorrect motor data identification",
"pg": 2587,
"c": "A fault has occurred during the identification routine. Fault value (r0949, interpret decimal): 10: Data set changeover during motor data identification. 101: Voltage amplitude even at 30% maximum current amplitude is too low to measure the inductance. 102, 104: Voltage limiting while measuring the inductance. 103: Maximum frequency exceeded during the rotating inductance measurement. 110: Motor not finely synchronized before the rotating measurement. 111: The zero mark is not received within 2 revolutions. 112:Fine synchronization is not realized within 8 seconds after the zero mark has been passed. 113: The power, torque or current limit is zero. 115: U/f control is active. 120: Error when evaluating the magnetizing inductance. 125: Cable resistance greater than the total resistance. 126: Series inductance greater than the total leakage inductance. 127: Identified leakage inductance negative. 128: Identified stator resistance negative. 129: Identified rotor resistance negative. 130: Drive data set changeover during the motor data identification routine. 140: The setpoint channel inhibits both directions. 160: Accelerating when determining kT, moment of inertia or reluctance torqu",
"r": "For fault value = 10: - do not initiate a data set changeover during the motor data identification. For fault value = 101: - increase current limit (p0640) or torque limit (p1520, p1521). - check current controller gain (p1715). - reduce current controller sampling time (p0115). It may be impossible to completely identify the L characteristic, as required current amplitude is too high. - suppress meas. (p1909, p1959). Re fault value = 102, 104: - reduce current limit (p0640). - check current controller P gain. - suppress meas. (p1909, p1959). For fault value = 103: - increase external moment of inertia (if possible). - reduce current controller sampling time (p0115). - suppress meas. (p1909, p1959). For fault value = 110: - before rotating measurement, traverse motor over zero mark. For fault value = 111: - it is possible that encoder does not have zero mark. Correct setting in p0404.15. - encoder pulse number was incorrectly entered. Correct setting in p0408. - if zero mark signal is defective, replace encoder. For fault value = 112: - upgrade encoder software. For fault value = 113: - check the limits (p0640, p1520, p1521, p1530, p1531), correct the zero values. For fault value =",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Drive: Incorrect motor data identification",
"pg": 718,
"c": "A fault has occurred during the identification routine. Fault value (r0949, interpret decimal): 1: Current limit value reached. 2: Identified stator resistance lies outside the expected range 0.1 ... 100% of Zn. 3: Identified rotor resistance lies outside the expected range 0.1 ... 100% of Zn. 4: identified stator reactance lies outside the expected range 50 ... 500 % of Zn. 5: identified magnetizing reactance lies outside the expected range 50 ... 500 % of Zn. 6: Identified rotor time constant lies outside the expected range 10 ms ... 5 s. 7: identified total leakage reactance lies outside the expected range 4 ... 50 % of Zn. 8: Identified stator leakage reactance lies outside the expected range 2 ... 50% of Zn. 9: Identified rotor leakage reactance lies outside the expected range 2 ... 50% of Zn. 10: Motor has been incorrectly connected. 11: Motor shaft rotates. 12: Ground fault detected. 15: Pulse inhibit occurred during motor data identification. 20: Identified threshold voltage of the semiconductor devices lies outside the expected range 0 ... 10 V. 30: Current controller in voltage limiting. 40: At least one identification contains errors. The identified parameters are not sa",
"r": "For fault value = 1 ... 40: - check whether motor data have been correctly entered in p0300, p0304 ... p0311. - is there an appropriate relationship between the motor power rating and that of the power unit? The ratio of the power unit to the rated motor current should not be less than 0.5 and not be greater than 4. - check connection type (star-delta). For fault value = 4, 7: - check whether the inductance in p0233 is correctly set. - check whether motor has been correctly connected (star-delta). For fault value = 11 in addition: - deactivate oscillation monitoring (p1909.7 = 1). For fault value = 12: - check the power cable connections. - check the motor. - check the CT.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f08501",
"cat": "comm",
"type": "fault",
"codes": [
"F08501",
"F8501",
"08501",
"8501"
],
"title": "PROFINET: 설정값 타임아웃",
"en": "PROFINET: Setpoint timeout",
"sub": "G120C · S120 · S210 · V90",
"meaning": "PROFINET에서 설정값 수신이 끊겼습니다. 버스 단선, 컨트롤러 OFF/STOP이 대표 원인입니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "comm",
"slug": "f08501",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 720
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2598
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 612
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 322
}
],
"per": {
"s120": {
"t": "PN/COMM BOARD: Setpoint timeout",
"pg": 2598,
"c": "The reception of setpoints from the COMM BOARD has been interrupted. - bus connection interrupted. - controller switched off. - controller set into the STOP state. - COMM BOARD defective.",
"r": "- Restore the bus connection and set the controller to RUN. - check the set monitoring time if the error persists (p2040). See also: p8840 (COMM BOARD monitoring time)",
"cls": "Communication error to the higher-level control system (9)",
"rx": "Infeed: OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "PN/COMM BOARD: Setpoint timeout",
"pg": 612,
"c": "The reception of setpoints from the COMM BOARD has been interrupted. - bus connection interrupted. - controller switched off. - controller set into the STOP state. - COMM BOARD defective.",
"r": "- Restore the bus connection and set the controller to RUN. - if the error is repeated, check the update time set in the bus configuration (HW Config).",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF3",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "PROFIdrive: Setpoint timeout",
"pg": 322,
"c": "The reception of setpoints from the PROFINET has been interrupted. • PROFINET connection interrupted. • Controller switched off. • Controller set into the STOP state. • PROFINET defective. Cause",
"r": "Restore the PROFINET connection and set the controller to RUN. SINAMICS V90, SIMOTICS S-1FL6 Operating Instructions, 05/2022, A5E37208830-010 Diagnostics 12.2 List of faults and alarms Remedy",
"cls": "Communication to the higher-level controller faulted (9)",
"rx": "OFF3",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "PROFINET: Setpoint timeout",
"pg": 720,
"c": "The reception of setpoints from PROFINET has been interrupted. - bus connection interrupted. - controller switched off. - controller set into the STOP state.",
"r": "- Restore the bus connection and set the controller to RUN. - if the error is repeated, check the update time set in the bus configuration (HW Config).",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF3 (IASC/DCBRK, NONE, OFF1, OFF2, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"PROFINET 케이블·포트 단선",
"IO 컨트롤러가 STOP 또는 전원 OFF",
"업데이트 시간(통신 주기) 설정 과소"
],
"steps": [
"PROFINET 케이블과 포트 LED(LINK/RX/TX)를 확인합니다.",
"IO 컨트롤러가 RUN인지 확인합니다.",
"통신 주기(update time)와 감시 시간을 확인합니다.",
"스위치·토폴로지 변경 여부를 확인합니다."
],
"tia": "Startdrive → PN 진단, TIA 온라인 진단 → PROFINET 진단.",
"params": [
"p2040"
],
"detail": 1,
"alt": [
{
"c": "F8501",
"t": "PROFIdrive: 설정값 타임아웃",
"en": "PROFIdrive: Setpoint timeout"
}
]
},
{
"id": "drive-f08502",
"cat": "comm",
"type": "fault",
"codes": [
"F08502",
"F8502",
"08502"
],
"title": "PROFINET: 라이프비트 감시 시간 초과",
"en": "PROFINET: Monitoring time sign-of-life expired",
"sub": "G120C · S120",
"meaning": "PROFINET 라이프비트(감시 신호)가 끊겼습니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "comm",
"slug": "f08502",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 720
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2598
}
],
"per": {
"s120": {
"t": "PN/COMM BOARD: Monitoring time sign-of-life expired",
"pg": 2598,
"c": "The monitoring time for the sign-of-life counter has expired. The connection to the COMM BOARD was interrupted.",
"r": "- check communications link. - check COMM BOARD.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "Infeed: OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "PROFINET: Monitoring time sign-of-life expired",
"pg": 720,
"c": "The monitoring time for the sign-of-life counter has expired. The connection to the PROFINET interface was interrupted.",
"r": "- Carry out a POWER ON (switch-off/switch-on). - Contact Technical Support.",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f08700",
"cat": "comm",
"type": "fault",
"codes": [
"F08700",
"F8700",
"08700"
],
"title": "CAN: 통신 오류",
"en": "CAN: Communications error",
"sub": "G120C · S120",
"meaning": "CAN 통신 오류입니다. 배선·종단저항·보레이트를 확인합니다.",
"cls": "Communication error to the higher-level control system (9)",
"react": "OFF3 (NONE, OFF1, OFF2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "comm",
"slug": "f08700",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 721
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2604
}
],
"per": {
"s120": {
"t": "CAN: Communications error",
"pg": 2604,
"c": "A CAN communications error has occurred. Fault value (r0949, interpret decimal): 1: The error counter for the send telegrams has exceeded the BUS OFF value 255. The bus disables the CAN controller. - bus cable short circuit. - incorrect baud rate. - incorrect bit timing. 2: The master no longer interrogated the CAN node status longer than for its \"life time\". The \"life time\" is obtained from the \"guard time\" (p8604[0]) multiplied by the \"life time factor\" (p8604[1]). - bus cable interrupted. - bus cable not connected. - incorrect baud rate. - incorrect bit timing. - master fault. Note: The fault response can be set as required using p8641. See also: p8604 (CAN life guarding), p8641 (CAN Abort Connection Option Code)",
"r": "- check the bus cable - check the baud rate (p8622). - check the bit timing (p8623). - check the master. The CAN controller must be manually restarted with p8608 = 1 after the cause of the fault has been resolved! See also: p8608 (CAN Clear Bus Off Error), p8622 (CAN bit rate), p8623 (CAN Bit Timing selection)",
"cls": "Communication error to the higher-level control system (9)",
"rx": "Infeed: NONE (OFF1, OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "CAN: Communications error",
"pg": 721,
"c": "A CAN communications error has occurred. Fault value (r0949, interpret decimal): 1: The error counter for the send telegrams has exceeded the BUS OFF value 255. The bus disables the CAN controller. - bus cable short circuit. - incorrect baud rate. - incorrect bit timing. 2: The Manager no longer interrogated the CAN node status for longer than its \"life time\". The \"life time\" is obtained from the \"guard time\" (p8604[0]) multiplied by the \"life time factor\" (p8604[1]). - bus cable interrupted. - bus cable not connected. - incorrect baud rate. - incorrect bit timing. - Manager has a fault. Note: The fault response can be set as required using p8641. See also: p8604 (CAN life guarding), p8641 (CAN Abort Connection Option Code)",
"r": "- check the bus cable - check the baud rate (p8622). - check the bit timing (p8623). - Check the Manager. The CAN controller must be manually restarted with p8608 = 1 after the cause of the fault has been resolved! See also: p8608 (CAN Clear Bus Off Error), p8622 (CAN bit rate), p8623 (CAN Bit Timing selection)",
"cls": "Communication error to the higher-level control system (9)",
"rx": "OFF3 (NONE, OFF1, OFF2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f1",
"cat": "drive",
"type": "fault",
"codes": [
"F1"
],
"title": "V20: 과전류",
"en": "Overcurrent",
"sub": "V20",
"meaning": "V20 전용 번호의 과전류입니다. G120의 F30001·F07801과는 다른 목록이므로 V20 매뉴얼 기준으로 보세요.",
"cls": "",
"react": "",
"ack": "IMMEDIATELY",
"models": [
"v20"
],
"fam": "v20",
"slug": "f1",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 35
}
],
"per": {
"v20": {
"t": "Overcurrent",
"pg": 35,
"c": "",
"r": "Check the following: • Motor power (P0307) must correspond to converter power (r0206). • Cable length limits must not be exceeded. • Motor cable and motor must have no short-circuits or earth faults. • Motor parameters must match the motor in use. • Value of stator resistance (P0350) must be correct. • Motor must not be obstructed or overloaded. • Increase ramp-up time (P1120) • Reduce starting boost level (P1312)",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": [],
"causes": [
"모터 출력(P0307)과 컨버터 용량(r0206) 불일치",
"케이블 허용 길이 초과",
"모터·케이블 단락·지락",
"모터 파라미터 불일치·고정자 저항(P0350) 오류",
"부하 걸림·과부하",
"가속 램프(P1120) 과단"
],
"steps": [
"모터 정격(P0307)과 컨버터 정격(r0206)을 비교합니다.",
"케이블 길이와 단락·지락을 확인합니다.",
"모터 파라미터와 P0350을 명판에 맞춥니다.",
"부하 걸림을 확인하고 가속시간(P1120)을 늘립니다.",
"기동 부스트(P1312)를 낮춰 재시험합니다."
],
"tia": "V20 BOP 또는 V-ASSISTANT에서 P0307, r0206, P0350, P1120 확인.",
"params": [
"P0307",
"r0206",
"P0350",
"P1120",
"P1312"
],
"detail": 1
},
{
"id": "drive-f100",
"cat": "drive",
"type": "fault",
"codes": [
"F100"
],
"title": "V20: 워치독 리셋",
"en": "Watchdog reset",
"sub": "V20",
"meaning": "기술지원 또는 교체 대상입니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f100",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "Watchdog reset",
"pg": 37,
"c": "",
"r": "Contact service department or change converter.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f101",
"cat": "drive",
"type": "fault",
"codes": [
"F101"
],
"title": "V20: 스택 오버플로",
"en": "Stack overflow",
"sub": "V20",
"meaning": "기술지원 또는 교체 대상입니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f101",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "Stack overflow",
"pg": 37,
"c": "",
"r": "Contact service department or change converter.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f11",
"cat": "drive",
"type": "fault",
"codes": [
"F11"
],
"title": "V20: 모터 과열",
"en": "Motor overtemperature",
"sub": "V20",
"meaning": "V20 모터 과열입니다. 소형 모터를 15Hz 이하로 장시간 운전할 때도 실제 온도와 무관하게 발생할 수 있습니다.",
"cls": "",
"react": "",
"ack": "IMMEDIATELY",
"models": [
"v20"
],
"fam": "v20",
"slug": "f11",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 35
}
],
"per": {
"v20": {
"t": "Motor overtemperature",
"pg": 35,
"c": "",
"r": "If the cause is motor overloaded, check the following: • Load or load step too high? • Motor nominal overtemperatures (P0626 - P0628) must be correct • Motor temperature warning level (P0604) must match This fault may occur if small motors are used and run at a frequency below 15 Hz, even though the motor temperature is within limits. Check the following: • Motor current is not in excess of the motor nominal current as indicated by the motor rating plate • Physical temperature of the motor lies within limits If these two conditions are satisfied, then set parameter P0335 = 1. 33",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": [],
"causes": [
"모터 과부하·부하 스텝 과대",
"모터 정격 과온도(P0626~P0628) 설정 오류",
"모터 온도 경고 레벨(P0604) 불일치",
"저주파(15Hz 이하) 연속 운전"
],
"steps": [
"모터 전류가 명판 정격을 넘지 않는지 확인합니다.",
"모터 실제 온도를 측정합니다.",
"P0626~P0628과 P0604를 실제 모터에 맞춥니다.",
"두 조건(전류·온도)이 정상인데 저주파 운전이 원인이면 P0335 = 1로 설정합니다."
],
"tia": "V20 BOP에서 P0604, P0626~P0628, P0335 확인.",
"params": [
"P0335",
"P0604",
"P0626"
],
"detail": 1
},
{
"id": "drive-f12",
"cat": "drive",
"type": "fault",
"codes": [
"F12"
],
"title": "V20: 컨버터 온도센서 신호 소실",
"en": "Converter temperature signal lost",
"sub": "V20",
"meaning": "기술지원 또는 교체 대상입니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f12",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Converter temperature signal lost",
"pg": 36,
"c": "",
"r": "Contact service department or change converter.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f1911",
"cat": "drive",
"type": "fault",
"codes": [
"F1911",
"1911"
],
"title": "PROFIdrive: 클록 동기 클록 실패",
"en": "PROFIdrive: Clock cycle synchronous operation clock cycle failure",
"sub": "V90",
"meaning": "전역 제어 텔레그램(클록 동기)이 실패했습니다. 물리 버스 구성과 통신 부하를 확인합니다.",
"cls": "Communication to the higher-level controller faulted (9)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f1911",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 313
}
],
"per": {
"v90": {
"t": "PROFIdrive: Clock cycle synchronous operation clock cycle failure",
"pg": 313,
"c": "The global control telegram to synchro- nize the clock cycles has failed - for several DP clock cycles or has violated the time grid specified in the parameterizing tele- gram over several consecutive DP clock cycles (refer to the bus cycle time, Tdp and Tpllw).",
"r": "• Check the physical bus configuration (ca- ble, connector, terminating resistor, shielding, etc.). • Check whether communication was briefly or permanently interrupted. • Check the bus and controller for utilization level (e.g. bus cycle time Tdp was set too short).",
"cls": "Communication to the higher-level controller faulted (9)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f1912",
"cat": "drive",
"type": "fault",
"codes": [
"F1912",
"1912"
],
"title": "PROFIdrive: 클록 동기 라이프비트 실패",
"en": "PROFIdrive: Clock cycle synchronous operation sign-of-life failure",
"sub": "V90",
"meaning": "클록 동기 운전의 라이프비트가 끊겼습니다.",
"cls": "Communication to the higher-level controller faulted (9)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f1912",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 313
}
],
"per": {
"v90": {
"t": "PROFIdrive: Clock cycle synchronous operation sign-of-life failure",
"pg": 313,
"c": "The maximum permissible number of errors in the controller sign-of-life (clock synchronous operation) has been exceed- ed in cyclic operation.",
"r": "• Physically check the bus (cables, connect- ors, terminating resistor, shielding, etc). • Correct the interconnection of the control- ler sign-of-life. • Check whether the controller correctly sends the sign-of-life (e.g. create a trace with STW2.12...STW2.15 and trigger sig- nal ZSW1.3). • Check the permissible telegram failure rate (p0925). • Check the bus and controller for utilization level (e.g. bus cycle time was set too short).",
"cls": "Communication to the higher-level controller faulted (9)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f2",
"cat": "drive",
"type": "fault",
"codes": [
"F2"
],
"title": "V20: 과전압",
"en": "Overvoltage",
"sub": "V20",
"meaning": "V20 과전압입니다. 감속 중 회생 에너지가 원인인 경우가 대부분입니다.",
"cls": "",
"react": "",
"ack": "IMMEDIATELY",
"models": [
"v20"
],
"fam": "v20",
"slug": "f2",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 35
}
],
"per": {
"v20": {
"t": "Overvoltage",
"pg": 35,
"c": "",
"r": "Check the following: • Supply voltage (P0210) must lie within limits indicated on rating plate. • Ramp-down time (P1121) must match inertia of load. • Required braking power must lie within specified limits. • Vdc controller must be enabled (P1240) and parameterized properly. Note: Regenerative mode can be caused by fast ramp downs or if the motor is driven by an active load. Higher inertia requires longer ramp times; otherwise, apply braking resistor.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": [],
"causes": [
"입력 전압(P0210)이 명판 범위를 벗어남",
"감속 시간(P1121)이 부하 관성에 비해 짧음",
"제동 능력 초과",
"Vdc 제어기(P1240) 미설정"
],
"steps": [
"입력 전압이 명판 범위인지 확인합니다.",
"감속 시간(P1121)을 관성에 맞게 늘립니다.",
"P1240 Vdc 제어기를 활성화합니다.",
"관성이 크면 제동저항을 적용합니다."
],
"tia": "V20 BOP 또는 V-ASSISTANT에서 P0210, P1121, P1240 확인.",
"params": [
"P0210",
"P1121",
"P1240"
],
"detail": 1
},
{
"id": "drive-f20",
"cat": "drive",
"type": "fault",
"codes": [
"F20"
],
"title": "V20: DC 리플 과대",
"en": "DC ripple too high",
"sub": "V20",
"meaning": "입력 배선과 전원 품질을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f20",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "DC ripple too high",
"pg": 36,
"c": "",
"r": "Check the mains supply wiring.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f200",
"cat": "drive",
"type": "fault",
"codes": [
"F200"
],
"title": "V20: 스크립트 오류",
"en": "Script error",
"sub": "V20",
"meaning": "스크립트를 확인해 수정합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f200",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "Script error",
"pg": 37,
"c": "",
"r": "Check the script and make necessary corrections.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f221",
"cat": "drive",
"type": "fault",
"codes": [
"F221"
],
"title": "V20: PID 피드백 최소값 미달",
"en": "PID feedback below minimum value",
"sub": "V20",
"meaning": "P2268 값과 피드백 이득을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f221",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "PID feedback below minimum value",
"pg": 37,
"c": "",
"r": "• Change value of P2268. • Adjust feedback gain.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f222",
"cat": "drive",
"type": "fault",
"codes": [
"F222"
],
"title": "V20: PID 피드백 최대값 초과",
"en": "PID feedback above maximum",
"sub": "V20",
"meaning": "P2267 값과 피드백 이득을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f222",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "PID feedback above maximum",
"pg": 37,
"c": "",
"r": "• Change value of P2267. • Adjust feedback gain.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f23",
"cat": "drive",
"type": "fault",
"codes": [
"F23"
],
"title": "V20: 출력 전류 리플 과대",
"en": "Output current ripple too high",
"sub": "V20",
"meaning": "출력 배선·모터 진동·P0296 설정을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f23",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Output current ripple too high",
"pg": 36,
"c": "",
"r": "• Check the output wiring. • Check the mechanical vibration of the motor. • Check whether the setting of converter response to high output current ripple (P0296) is correct.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f26",
"cat": "drive",
"type": "fault",
"codes": [
"F26"
],
"title": "V20: 내부 오류",
"en": "Internal error",
"sub": "V20",
"meaning": "전원 재투입 후 반복되면 교체를 검토합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f26",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Internal error",
"pg": 36,
"c": "",
"r": "• Power-cycle converter. • Contact service department or change converter.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f3",
"cat": "drive",
"type": "fault",
"codes": [
"F3"
],
"title": "V20: 저전압",
"en": "Undervoltage",
"sub": "V20",
"meaning": "V20 저전압입니다. 입력 전원이 낮거나 순단이 있었습니다.",
"cls": "",
"react": "",
"ack": "IMMEDIATELY",
"models": [
"v20"
],
"fam": "v20",
"slug": "f3",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 35
}
],
"per": {
"v20": {
"t": "Undervoltage",
"pg": 35,
"c": "",
"r": "Check supply voltage.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": [],
"causes": [
"입력 전원 저하·순단",
"입력 배선·휴즈 불량"
],
"steps": [
"입력 전원과 배선을 확인합니다.",
"전원 복귀 후 리셋합니다."
],
"tia": "V20 BOP에서 r0026 확인.",
"params": [
"r0026"
],
"detail": 1
},
{
"id": "drive-f30001",
"cat": "drive",
"type": "fault",
"codes": [
"F30001",
"30001"
],
"title": "전력부: 과전류",
"en": "Power unit: Overcurrent",
"sub": "G120C · S120 · S210 · V90",
"meaning": "파워유닛의 전류 감시가 동작해 펄스를 차단했습니다(OFF2). 폴트 값 r0949에 어느 상에서 걸렸는지가 남습니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30001",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 726
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2613
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 617
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 323
}
],
"per": {
"s120": {
"t": "Power unit: Overcurrent",
"pg": 2613,
"c": "The power unit has detected an overcurrent condition. - closed-loop control is incorrectly parameterized. - motor has a short-circuit or fault to ground (frame). - U/f operation: Up ramp set too low. - U/f operation: Rated motor current is significantly greater than that of the Motor Module. - infeed: High discharge and post-charging currents for voltage dip. - infeed: High post-charging currents for overload when motoring and DC link voltage dip. - infeed: Short-circuit currents at power-up due to the missing line reactor. - power cables are not correctly connected. - the power cables exceed the maximum permissible length. - power unit defective. - line phase interrupted. Additional causes for a parallel switching device (r0108.15 = 1): - a power unit has tripped (powered down) due to a ground fault. - the closed-loop circulating current control is either too slow or has been set too fast. Fault value (r0949, interpret bitwise binary): Bit 0: Phase U. Bit 1: Phase V. Bit 2: Phase W. Bit 3: Overcurrent in the DC link. Note: Fault value = 0 means that the phase with overcurrent is not recognized (e.g. for blocksize device).",
"r": "- check the motor data - if required, carry out commissioning. - check the motor circuit configuration (star/delta). - U/f operation: Increase up ramp. - U/f operation: Check the assignment of the rated currents of the motor and Motor Module. - infeed: Check the line supply quality. - infeed: Reduce the motor load. - infeed: Check the correct connection of the line filter and the line commutating reactor. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit. - check the line supply phases. For a parallel switching device (r0108.15 = 1) the following additionally applies: - check the ground fault monitoring thresholds (p0287). - check the setting of the closed-loop circulating current control (p7036, p7037).",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: overcurrent",
"pg": 617,
"c": "The drive has detected an overcurrent condition. - closed-loop control is incorrectly parameterized. - motor has a short-circuit or fault to ground (frame). - the rated motor current is significantly higher than that of the drive. - infeed: High discharge and post-charging currents for line voltage dip. - infeed: High post-charging currents for overload when motoring and DC link voltage dip. - infeed: Short-circuit currents at switch-on as there is no commutating reactor. - power cables are not correctly connected. - the power cables exceed the maximum permissible length. - defective drive. - line phase interrupted. Fault value (r0949, interpret bitwise binary): Bit 0: Phase U. Bit 1: Phase V. Bit 2: Phase W. Bit 3: Overcurrent in the DC link. Note: Fault value = 0 means that the phase with overcurrent is not recognized. Faults and alarms 17.2 List of faults and alarms",
"r": "- check the motor data - if required, carry out commissioning. - check the assignment of the rated motor and drive currents. - infeed: Check the line supply quality. - infeed: Reduce the motor load. - infeed: Check the correct connection of the line filter and the line commutating reactor. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace drive. - check the line supply phases.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Power unit: Overcurrent",
"pg": 323,
"c": "The power unit has detected an overcur- rent condition. • Closed-loop control is incorrectly pa- rameterized. • Controller parameters are not proper. • Motor has a short-circuit or fault to ground (frame). • Power cables are not correctly con- nected. • Power cables exceed the maximum permissible length. • Power unit defective. • Line phase interrupted.",
"r": "• Check the motor data - if required, carry out commissioning. • Modify speed loop Kp (p29120), position loop Kv (p29110). • Check the motor circuit configuration (star-delta). • Check the power cable connections. • Check the power cables for short-circuit or ground fault. • Check the length of the power cables. • Replace power unit. • Check the line supply phases. • Check the external braking resistor con- nection.",
"cls": "Power electron- ics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: Overcurrent",
"pg": 726,
"c": "The power unit has detected an overcurrent condition. - closed-loop control is incorrectly parameterized. - motor has a short-circuit or fault to ground (frame). - U/f operation: Up ramp set too low. - U/f operation: rated current of motor much greater than that of power unit. - High discharge and post-charging current for line supply voltage interruptions. - High post-charging currents for overload when motoring and DC link voltage dip. - short-circuit currents at switch-on due to the missing line reactor. - power cables are not correctly connected. - power cables exceed the maximum permissible length. - power unit defective. - line phase interrupted. Fault value (r0949, interpret bitwise binary): Bit 0: Phase U. Bit 1: Phase V. Bit 2: Phase W. Bit 3: Overcurrent in the DC link. Note: Fault value = 0 means that the phase with overcurrent is not recognized.",
"r": "- check the motor data - if required, carry out commissioning. - check the motor circuit configuration (star/delta). - U/f operation: Increase up ramp. - U/f operation: Check assignment of rated currents of motor and power unit. - check the line supply quality. - reduce motor load. - correct connection of line reactor. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit. - check the line supply phases.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"모터·모터 케이블의 상간 단락 또는 지락",
"가속 램프(p1120)가 짧거나 부하가 큼",
"모터 정격·성형/델타 결선 등 모터 데이터 불일치",
"모터 케이블이 허용 길이를 초과",
"파워유닛 결함"
],
"steps": [
"전원을 차단하고 DC링크 방전을 기다립니다. 표시등이 꺼진 것을 확인한 뒤 작업합니다.",
"모터 케이블과 권선의 절연·단락을 자격자와 함께 확인합니다.",
"모터 명판과 p0304~p0311 등 모터 데이터, 성형/델타 결선을 대조합니다.",
"가속 시간 p1120·p1130을 늘려 재시험합니다.",
"케이블 길이를 하드웨어 매뉴얼 한도와 비교하고, 반복되면 파워유닛 교체를 검토합니다."
],
"tia": "Startdrive/STARTER → Diagnostics → Alarm list에서 F30001 선택 → Fault value(r0949). TIA에서는 SINA_PARA로 r0949 판독.",
"params": [
"r0949",
"p1120",
"p1130",
"p0640"
],
"warn": "DC링크는 전원 차단 후에도 충전되어 있습니다. 방전 확인 전 모터 케이블을 만지지 마세요.",
"detail": 1
},
{
"id": "drive-f30002",
"cat": "drive",
"type": "fault",
"codes": [
"F30002",
"30002"
],
"title": "전력부: DC링크 과전압",
"en": "Power unit: DC link voltage overvoltage",
"sub": "G120C · S120 · S210 · V90",
"meaning": "DC링크 전압이 파워유닛 한계를 넘었습니다. 감속 중인 부하가 에너지를 되돌려 주거나, 램프다운이 너무 짧을 때 자주 납니다.",
"cls": "DC link overvoltage (4)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30002",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 726
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2614
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 618
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 323
}
],
"per": {
"s120": {
"t": "Power unit: DC link voltage overvoltage",
"pg": 2614,
"c": "The power unit has detected overvoltage in the DC link. - motor regenerates too much energy. - device connection voltage too high. - when operating with a Voltage Sensing Module (VSM), the phase assignment L1, L2, L3 at the VSM differs from the phase assignment at the power unit. - line phase interrupted. Fault value (r0949, interpret decimal): DC link voltage at the time of trip [0.1 V].",
"r": "- increase the ramp-down time - activate the DC link voltage controller (p1240) - use a brake resistor or Active Line Module - increase the current limit of the infeed or use a larger module (for the Active Line Module) - check the device supply voltage - check and correct the phase assignment at the VSM and at the power unit - check the line supply phases. See also: p0210 (Drive unit line supply voltage), p1240 (Vdc controller or Vdc monitoring configuration)",
"cls": "DC link overvoltage (4)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: DC link overvoltage",
"pg": 618,
"c": "The drive has detected an overvoltage condition in the DC link. - motor regenerates too much energy. - device supply voltage too high. - line phase interrupted. Fault value (r0949, interpret decimal): DC link voltage at the time of trip [0.1 V].",
"r": "- increase the ramp-down time - use a braking resistor. - use a drive with a higher power rating. - check the device supply voltage (p0210). - check the line supply phases. See also: p0210 (Drive unit line supply voltage)",
"cls": "DC link overvoltage (4)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "DC link voltage, overvoltage",
"pg": 323,
"c": "The power unit has detected overvoltage in the DC link. • Motor regenerates too much energy. • Device connection voltage too high. • Line phase interrupted.",
"r": "• Increase the ramp-down time. • Activate the DC link voltage controller. • Use a braking resistor. • Increase the current limit of the infeed or use a larger module. • Check the device supply voltage. • Check the line supply phases.",
"cls": "DC link over- voltage (4)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: DC link voltage overvoltage",
"pg": 726,
"c": "The power unit has detected an overvoltage condition in the DC link. - motor regenerates too much energy. - line supply voltage too high. - line phase interrupted. - DC link voltage control switched off. - dynamic response of DC link voltage controller excessive or insufficient. Fault value (r0949, interpret decimal): DC link voltage at the time of trip [0.1 V].",
"r": "-increase the ramp-down time (p1121). - set the rounding times (p1130, p1136). This is particularly recommended in U/f operation to relieve the DC link voltage controller with rapid ramp-down times of the ramp-function generator. - Activate the DC link voltage controller (p1240, p1280). - adapt the dynamic response of the DC link voltage controller (p1243, p1247, p1283, p1287). - check the line supply and DC link voltage. set p0210 as low as possible (also see A07401, p1294 = 0). - check and correct the phase assignment at the power unit. - check the line supply phases. See also: p0210 (Drive unit line supply voltage), p1240 (Vdc controller configuration (vector control))",
"cls": "DC link overvoltage (4)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"무거운 부하를 급히 감속해 회생 에너지가 유입",
"감속 램프(p1121)가 너무 짧음",
"Vdc_max 컨트롤러가 꺼져 있음",
"공급 전압이 높거나 상이 결손"
],
"steps": [
"r0026으로 DC링크 전압을 확인하고 p0210 설정과 비교합니다.",
"감속 시간 p1121을 늘리고 Vdc_max(p1240/p1280) 설정을 확인합니다.",
"계속 회생하는 부하라면 제동저항 또는 Active Line Module 구성을 검토합니다.",
"공급 전원 전압·상 결손은 자격자 또는 전력품질 기록계로 확인합니다."
],
"tia": "Startdrive → r0026, r1242 모니터링. TIA Watch Table에서 r0026 추이 기록.",
"params": [
"r0026",
"p0210",
"p1121",
"p1240",
"p1280"
],
"detail": 1
},
{
"id": "drive-f30003",
"cat": "drive",
"type": "fault",
"codes": [
"F30003",
"30003"
],
"title": "전력부: DC링크 저전압",
"en": "Power unit: DC link voltage undervoltage",
"sub": "G120C · S120 · S210 · V90",
"meaning": "DC링크 전압이 최소치 아래로 떨어졌습니다. 순간 정전, 상 결손, 인피드(Line Module) 정지가 대표 원인입니다.",
"cls": "Infeed faulted (13)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30003",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 727
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2615
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 618
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 323
}
],
"per": {
"s120": {
"t": "Power unit: DC link voltage undervoltage",
"pg": 2615,
"c": "The power unit has detected an undervoltage condition in the DC link. - line supply failure - line supply voltage below the permissible value. - line supply infeed failed or interrupted. - line phase interrupted. Note: The monitoring threshold for undervoltage in the DC link is indicated in r0296.",
"r": "- check the line supply voltage - check the line supply infeed and observe the fault messages relating to it (if there are any) - check the line supply phases. - check the line supply voltage setting (p0210). - booksize units: check the setting of p0278. Note: The ready signal for the infeed (r0863) must be interconnected to the associated drive inputs (p0864). See also: p0210 (Drive unit line supply voltage)",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: DC link undervoltage",
"pg": 618,
"c": "The power unit has detected an undervoltage condition in the DC link. - line supply failure - line supply voltage below the permissible value. - line supply infeed failed or interrupted. - line phase interrupted.",
"r": "- check the line supply voltage - check the line supply infeed and observe the fault messages relating to it (if there are any) - check the line supply phases. - check the line supply voltage setting (p0210). See also: p0210 (Drive unit line supply voltage)",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "DC link voltage, undervoltage",
"pg": 323,
"c": "The power unit has detected an un- dervoltage condition in the DC link. • Line supply failure • Line supply voltage below the permis- sible value. • Line supply infeed failed or interrupt- ed. • Line phase interrupted.",
"r": "• Check the line supply voltage • Check the line supply infeed and observe the fault messages relating to it (if there are any) • Check the line supply phases. • Check the line supply voltage setting.",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: DC link voltage undervoltage",
"pg": 727,
"c": "The power unit has detected an undervoltage condition in the DC link. - line supply failure - line supply voltage below the permissible value. - line phase interrupted. Note: The monitoring threshold for the DC link undervoltage is the minimum of the following values: - for a calculation, refer to p0210.",
"r": "- check the line supply voltage - check the line supply phases. See also: p0210 (Drive unit line supply voltage)",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"공급 순단 또는 낮은 전압",
"메인 회로 상 결손·휴즈 단선",
"S120에서 인피드가 정지·고장",
"큰 부하 투입으로 순간 전압 강하"
],
"steps": [
"r0026으로 DC링크 전압 추이를 먼저 봅니다.",
"휴즈와 3상을 확인합니다(활선 점검은 자격자).",
"S120이면 인피드의 자체 폴트 메시지를 함께 확인합니다.",
"전원 복귀 후에도 반복되면 공급 용량·케이블 전압강하를 점검합니다."
],
"tia": "Startdrive → r0026, 인피드 진단. TIA에서는 OB82/OB86 발생 여부도 함께 확인.",
"params": [
"r0026",
"p0210"
],
"detail": 1
},
{
"id": "drive-f30004",
"cat": "drive",
"type": "fault",
"codes": [
"F30004",
"30004"
],
"title": "전력부: 방열판 과열",
"en": "Power unit: Overtemperature heat sink AC inverter",
"sub": "G120C · S120 · S210 · V90",
"meaning": "파워유닛 방열판 온도가 허용치를 넘었습니다. 경고 단계는 A05000입니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30004",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 727
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2615
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 618
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 323
}
],
"per": {
"s120": {
"t": "Power unit: Overtemperature heat sink AC inverter",
"pg": 2615,
"c": "The temperature of the power unit heat sink has exceeded the permissible limit value. - insufficient cooling, fan failure. - overload. - ambient temperature too high. - pulse frequency too high. Fault value (r0949): Temperature [1 bit = 0.01 °C].",
"r": "- check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency. Notice: This fault can only be acknowledged after this alarm threshold for alarm A05000 has been undershot. See also: p1800",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Overtemperature heat sink AC inverter",
"pg": 618,
"c": "The temperature of the power unit heat sink has exceeded the permissible limit value. - insufficient cooling, fan failure. - overload. - ambient temperature too high. - pulse frequency too high. Fault value (r0949, interpret decimal): Temperature [0.01 °C].",
"r": "- check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency. Notice: This fault can only be acknowledged after the alarm threshold for alarm A05000 has been undershot.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Drive heat sink overtemperature",
"pg": 323,
"c": "The temperature of the power unit heat sink has exceeded the permissible limit value. • Insufficient cooling, fan failure. • Overload. • Surrounding temperature too high. • Pulse frequency too high.",
"r": "• Check whether the fan is running. • Check the fan elements. • Check whether the surrounding tempera- ture is in the permissible range. • Check the motor load. • Reduce the pulse frequency if this is high- er than the rated pulse frequency.",
"cls": "Power electron- ics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: Overtemperature heat sink AC inverter",
"pg": 727,
"c": "The temperature of the power unit heat sink has exceeded the permissible limit value. - Insufficient cooling, fan failure. - Overload. - Ambient temperature too high. - pulse frequency too high. Fault value (r0949, interpret decimal): Temperature [1 bit = 0.01 °C].",
"r": "- Check whether the fan is running. - Check the fan elements. - Check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency. Notice: This fault can only be acknowledged after the alarm threshold for alarm A05000 has been undershot. See also: p1800 (Pulse frequency setpoint)",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"팬 정지 또는 냉각 경로 막힘",
"주변 온도가 높음",
"과부하 또는 기준보다 높은 펄스 주파수(p1800)"
],
"steps": [
"팬이 도는지, 필터·방열판에 먼지가 쌓였는지 확인합니다.",
"드라이브 주변 온도를 측정합니다.",
"부하율과 펄스 주파수 p1800을 확인합니다.",
"팬 교체 주기와 막힘 상태를 정비 이력에 남깁니다."
],
"tia": "Startdrive → r0036, r0037(온도).",
"params": [
"r0037",
"p1800"
],
"detail": 1
},
{
"id": "drive-f30005",
"cat": "drive",
"type": "fault",
"codes": [
"F30005",
"30005"
],
"title": "전력부: I2t 과부하",
"en": "Power unit: Overload I2t",
"sub": "G120C · S120 · S210 · V90",
"meaning": "정격 전류를 오래 넘겨 파워유닛 열부하 모델(r0036)이 100%에 도달했습니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30005",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 728
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2615
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 619
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 323
}
],
"per": {
"s120": {
"t": "Power unit: Overload I2t",
"pg": 2615,
"c": "The power unit was overloaded (r0036 = 100 %). - the permissible rated power unit current was exceeded for an inadmissibly long time. - the permissible load duty cycle was not maintained. Fault value (r0949, interpret decimal): I2t [100 % = 16384].",
"r": "- reduce the continuous load. - adapt the load duty cycle. - check the motor and power unit rated currents. See also: r0036, r0206, p0206, p0307",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Overload I2t",
"pg": 619,
"c": "The power unit was overloaded (r0036 = 100 %). - the permissible rated power unit current was exceeded for an inadmissibly long time. - the permissible load duty cycle was not maintained. Fault value (r0949, interpret decimal): I2t [100 % = 16384].",
"r": "- reduce the continuous load. - adapt the load duty cycle. - check the motor and power unit rated currents. See also: r0307 (Rated motor power)",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Power unit: Overload I2t",
"pg": 323,
"c": "The power unit was overloaded. • The permissible rated power unit cur- rent was exceeded for an inadmissibly long time. • The permissible load duty cycle was not maintained. Cause",
"r": "• Reduce the continuous load. • Adapt the load duty cycle. • Check the motor and power unit rated currents. 321 Remedy",
"cls": "Power electron- ics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: Overload I2t",
"pg": 728,
"c": "The power unit was overloaded (r0036 = 100 %). - the permissible rated power unit current was exceeded for an inadmissibly long time. - the permissible load duty cycle was not maintained. Fault value (r0949, interpret decimal): I2t [100 % = 16384].",
"r": "- reduce the continuous load. - adapt the load duty cycle. - check the motor and power unit rated currents. - reduce the current limit (p0640). - during operation with U/f characteristic: reduce the integral time of the current limiting controller (p1341). See also: r0036 (Power unit overload I2t), r0206 (Rated power unit power), p0307 (Rated motor power)",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"연속 부하가 파워유닛 정격에 비해 큼",
"반복 듀티가 정격 주기를 초과",
"모터와 파워유닛 정격 전류 불일치"
],
"steps": [
"r0036 열부하율과 실제 부하 전류를 확인합니다.",
"모터·파워유닛 정격 전류를 비교합니다.",
"듀티 사이클과 전류 제한 p0640을 조정합니다.",
"반복되면 한 단계 큰 파워유닛을 검토합니다."
],
"tia": "Startdrive → r0036, r0067. TIA Watch Table로 부하 전류 추이 기록.",
"params": [
"r0036",
"p0640"
],
"detail": 1
},
{
"id": "drive-f30011",
"cat": "drive",
"type": "fault",
"codes": [
"F30011",
"30011"
],
"title": "전력부: 입력(주회로) 결상",
"en": "Power unit: Line phase failure in main circuit",
"sub": "G120C · S120 · S210 · V90",
"meaning": "DC링크 리플이 커져 입력 상 하나가 빠졌거나 불평형이라고 판단했습니다.",
"cls": "Network fault (2)",
"react": "OFF2 (OFF1)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30011",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 728
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2617
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 619
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 324
}
],
"per": {
"s120": {
"t": "Power unit: Line phase failure in main circuit",
"pg": 2617,
"c": "At the power unit, the DC link voltage ripple has exceeded the permissible limit value. Possible causes: - A line phase has failed. - The 3 line phases are inadmissibly unsymmetrical. - The capacitance of the DC link capacitor forms a resonance frequency with the line inductance and the reactor integrated in the power unit. - the fuse of a phase of a main circuit has ruptured. - A motor phase has failed. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- check the main circuit fuses. - Check whether a single-phase load is distorting the line voltages. - Detune the resonant frequency with the line inductance by using an upstream line reactor. - Dampen the resonant frequency with the line inductance by switching over the DC link voltage compensation in the software (see p1810) – or increase the smoothing (see p1806). However, this can have a negative impact on the torque ripple at the motor output. - check the motor feeder cables.",
"cls": "Network fault (2)",
"rx": "OFF2 (OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Line phase failure in main circuit",
"pg": 619,
"c": "At the power unit, the DC link voltage ripple has exceeded the permissible limit value. Possible causes: - a line phase has failed. - the 3 line phases are inadmissibly asymmetrical. - the capacitance of the DC link capacitor forms a resonance frequency with the line inductance and the reactor integrated in the power unit. - the fuse of a phase of a main circuit has ruptured. - a motor phase has failed. - for power units operated on a single phase, the permissible active power was exceeded. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- check the main circuit fuses. - check whether a single-phase load is distorting the line voltages. - Detune the resonant frequency with the line inductance by using an upstream line reactor. - Dampen the resonant frequency with the line inductance by switching over the DC link voltage compensation in the software (see p1810) – or increase the smoothing (see p1806). However, this can have a negative impact on the torque ripple at the motor output. - check the motor feeder cables. Faults and alarms 17.2 List of faults and alarms",
"cls": "Network fault (2)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Line phase failure in main circuit",
"pg": 324,
"c": "At the power unit, the DC link voltage ripple has exceeded the permissible limit value. Possible causes: • A line phase has failed. • The 3 line phases are inadmissibly unsymmetrical. • The fuse of a phase of a main circuit has ruptured. • A motor phase has failed.",
"r": "• Check the main circuit fuses. • Check whether a single-phase load is dis- torting the line voltages. • Check the motor feeder cables.",
"cls": "Network fault (2)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: Line phase failure in main circuit",
"pg": 728,
"c": "At the power unit, the DC link voltage ripple has exceeded the permissible limit value. Possible causes: - a line phase has failed. - the 3 line phases are inadmissibly asymmetrical. - the capacitance of the DC link capacitor forms a resonance frequency with the line inductance and the reactor integrated in the power unit. - the fuse of a phase of a main circuit has ruptured. - a motor phase has failed. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- check the main circuit fuses. - check whether a single-phase load is distorting the line voltages. - Detune the resonant frequency with the line inductance by using an upstream line reactor. - Dampen the resonant frequency with the line inductance by switching over the DC link voltage compensation in the software (see p1810) – or increase the smoothing (see p1806). However, this can have a negative impact on the torque ripple at the motor output. - check the motor feeder cables.",
"cls": "Network fault (2)",
"rx": "OFF2 (OFF1)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"메인 휴즈 단선 또는 상 결손",
"상간 전압 불평형",
"전원과 드라이브 사이 공진",
"모터 상 결손"
],
"steps": [
"전원 차단 후 메인 휴즈를 확인합니다.",
"3상 전압을 측정합니다(활선은 자격자).",
"단상 부하로 인한 불평형이 있는지 확인합니다.",
"모터 케이블 상을 끝까지 점검합니다."
],
"tia": "Startdrive → Alarm list, r0069(상 전류).",
"params": [
"r0069"
],
"detail": 1
},
{
"id": "drive-f30012",
"cat": "drive",
"type": "fault",
"codes": [
"F30012",
"30012"
],
"title": "전력부: 방열판 온도센서 단선",
"en": "Power unit: Temperature sensor heat sink wire breakage",
"sub": "G120C · S120",
"meaning": "방열판 온도센서 배선이 끊어졌거나 커넥터가 빠졌습니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30012",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 728
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2617
}
],
"per": {
"s120": {
"t": "Power unit: Temperature sensor heat sink wire breakage",
"pg": 2617,
"c": "The connection to a heat sink temperature sensor in the power unit is interrupted. Fault value (r0949, interpret hexadecimal): Bit 0: Module slot (electronics slot) Bit 1: Air intake Bit 2: Inverter 1 Bit 3: Inverter 2 Bit 4: Inverter 3 Bit 5: Inverter 4 Bit 6: Inverter 5 Bit 7: Inverter 6 Bit 8: Rectifier 1 Bit 9: Rectifier 2",
"r": "Contact the manufacturer.",
"cls": "Power electronics faulted (5)",
"rx": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Temperature sensor heat sink wire breakage",
"pg": 728,
"c": "The connection to a heat sink temperature sensor in the power unit is interrupted. Fault value (r0949, interpret hexadecimal): Bit 0: Module slot (electronics slot) Bit 1: Air intake Bit 2: Inverter 1 Bit 3: Inverter 2 Bit 4: Inverter 3 Bit 5: Inverter 4 Bit 6: Inverter 5 Bit 7: Inverter 6 Bit 8: Rectifier 1 Bit 9: Rectifier 2",
"r": "Contact the manufacturer.",
"cls": "Power electronics faulted (5)",
"rx": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30013",
"cat": "drive",
"type": "fault",
"codes": [
"F30013",
"30013"
],
"title": "전력부: 방열판 온도센서 단락",
"en": "Power unit: Temperature sensor heat sink short-circuit",
"sub": "G120C · S120",
"meaning": "방열판 온도센서 배선이 단락됐습니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30013",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 729
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2618
}
],
"per": {
"s120": {
"t": "Power unit: Temperature sensor heat sink short-circuit",
"pg": 2618,
"c": "The heat sink temperature sensor in the power unit is short-circuited. Fault value (r0949, interpret hexadecimal): Bit 0: Module slot (electronics slot) Bit 1: Air intake Bit 2: Inverter 1 Bit 3: Inverter 2 Bit 4: Inverter 3 Bit 5: Inverter 4 Bit 6: Inverter 5 Bit 7: Inverter 6 Bit 8: Rectifier 1 Bit 9: Rectifier 2",
"r": "Contact the manufacturer.",
"cls": "Power electronics faulted (5)",
"rx": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Temperature sensor heat sink short-circuit",
"pg": 729,
"c": "The heat sink temperature sensor in the power unit is short-circuited. Fault value (r0949, interpret hexadecimal): Bit 0: Module slot (electronics slot) Bit 1: Air intake Bit 2: Inverter 1 Bit 3: Inverter 2 Bit 4: Inverter 3 Bit 5: Inverter 4 Bit 6: Inverter 5 Bit 7: Inverter 6 Bit 8: Rectifier 1 Bit 9: Rectifier 2",
"r": "Contact the manufacturer.",
"cls": "Power electronics faulted (5)",
"rx": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30015",
"cat": "drive",
"type": "fault",
"codes": [
"F30015",
"30015"
],
"title": "전력부: 모터 케이블 결상",
"en": "Power unit: Phase failure motor cable",
"sub": "G120C · S120 · S210 · V90",
"meaning": "드라이브와 모터 사이 케이블에서 상 하나가 끊긴 것으로 감지했습니다.",
"cls": "Application/technological function faulted (17)",
"react": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30015",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 729
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2618
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 620
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 324
}
],
"per": {
"s120": {
"t": "Power unit: Phase failure motor cable",
"pg": 2618,
"c": "A phase failure in the motor feeder cable was detected. The signal can also be output in the following case: - the motor is correctly connected, however the closed-speed control is instable and therefore an oscillating torque is generated. Note: Chassis power units do not feature phase failure monitoring.",
"r": "- check the motor feeder cables. - check the speed controller settings.",
"cls": "Application / technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: phase failure motor cable",
"pg": 620,
"c": "A phase failure in the motor feeder cable was detected. The signal can also be output in the following case: The motor is correctly connected, however the closed-speed control is instable and therefore an oscillating torque is generated.",
"r": "- check the motor feeder cables. - check the speed controller settings.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Phase failure motor cable",
"pg": 324,
"c": "A phase failure in the motor feeder cable was detected. The signal can also be output in the fol- lowing case: The motor is correctly connected, howev- er the closed-speed control is instable and therefore an oscillating torque is generat- ed.",
"r": "• Check the motor feeder cables. • Check the speed controller settings.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: Phase failure motor cable",
"pg": 729,
"c": "A phase failure in the motor feeder cable was detected. The signal can also be output in the following cases: - the motor is correctly connected, but the drive has stalled in U/f control. In this case, a current of 0 A is possibly measured in one phase due to asymmetry of the currents. - the motor is correctly connected, however the closed-speed control is instable and therefore an oscillating torque is generated. Note: Chassis power units do not feature phase failure monitoring.",
"r": "- check the motor feeder cables. - increase the ramp-up or ramp-down time (p1120) if the drive has stalled in U/f control. - check the speed controller settings.",
"cls": "Application/technological function faulted (17)",
"rx": "OFF2 (NONE, OFF1, OFF3)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"케이블 도체 단선 또는 단자 풀림",
"U/f 운전에서 stall, 불안정한 속도 루프가 같은 현상을 만듦"
],
"steps": [
"드라이브–모터 케이블과 단자를 양끝에서 확인합니다.",
"U/f 운전이면 램프 시간을 늘려 stall을 없앱니다.",
"케이블을 교체하거나 단자를 재체결합니다."
],
"tia": "Startdrive → Alarm list, r0069.",
"params": [
"r0069",
"p1120"
],
"detail": 1
},
{
"id": "drive-f30017",
"cat": "drive",
"type": "fault",
"codes": [
"F30017",
"30017"
],
"title": "전력부: 하드웨어 전류제한 반복",
"en": "Power unit: Hardware current limit has responded too often",
"sub": "G120C · S120 · S210",
"meaning": "해당 상의 하드웨어 전류 제한이 너무 자주 동작했습니다. 제어 파라미터·부하·전원 측 문제를 함께 봐야 합니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30017",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 729
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2619
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 620
}
],
"per": {
"s120": {
"t": "Power unit: Hardware current limit has responded too often",
"pg": 2619,
"c": "The hardware current limitation in the relevant phase (see A30031, A30032, A30033) has responded too often. The number of times the limit has been exceeded depends on the design and type of power unit. For infeed units, the following applies: - closed-loop control is incorrectly parameterized. - load on the infeed is too high. - Voltage Sensing Module incorrectly connected. - line reactor missing or the incorrect type. - power unit defective. The following applies to Motor Modules: - closed-loop control is incorrectly parameterized. - fault in the motor or in the power cables. - the power cables exceed the maximum permissible length. - motor load too high - power unit defective. Fault value (r0949, interpret binary): Bit 0: Phase U Bit 1: Phase V Bit 2: Phase W",
"r": "For infeed units, the following applies: - check the controller settings and reset and identify the controller if necessary (p0340 = 2, p3410 = 5) - reduce the load and increase the DC-link capacitance or use a higher-rating infeed if necessary - check the connection of the optional Voltage Sensing Module - check the connection and technical data of the line reactor - check the power cables for short-circuit or ground fault. - replace power unit. The following applies to Motor Modules: - check the motor data and if required, recalculate the controller parameters (p0340 = 3). As an alternative, run a motor data identification (p1910 = 1, p1960 = 1). - check the motor circuit configuration (star-delta). - check the motor load. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Hardware current limit has responded too often",
"pg": 620,
"c": "The hardware current limitation in the relevant phase (see A30031, A30032, A30033) has responded too often. The number of times the limit has been exceeded depends on the design and type of power unit. For infeed units, the following applies: - closed-loop control is incorrectly parameterized. - load on the infeed is too high. - line reactor missing or the incorrect type. - power unit defective. The following applies to Motor Modules: - closed-loop control is incorrectly parameterized. - fault in the motor or in the power cables. - the power cables exceed the maximum permissible length. - motor load too high - power unit defective. Fault value (r0949, interpret binary): Bit 3: phase U Bit 4: phase V Bit 5: phase W Additional bits: Only for internal Siemens troubleshooting. Note: Fault value = 0 means that the phase with current limiting is not recognized (e.g. for blocksize device). Faults and alarms 17.2 List of faults and alarms",
"r": "For infeed units, the following applies: - check the controller settings and reset and identify the controller if necessary (p0340 = 2, p3410 = 5) - reduce the load and increase the DC link capacitance or use a higher-rating infeed if necessary - check the connection and technical data of the commutating reactor. - check the power cables for short-circuit or ground fault. - replace power unit. The following applies to Motor Modules: - check the motor data and if required, recalculate the controller parameters (p0340 = 3). As an alternative, run a motor data identification (p1910 = 1, p1960 = 1). - check the motor circuit configuration (star-delta). - check the motor load. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Power unit: Hardware current limit has responded too often",
"pg": 729,
"c": "The hardware current limitation in the relevant phase (see A30031, A30032, A30033) has responded too often. The number of times the limit has been exceeded depends on the design and type of power unit. - closed-loop control is incorrectly parameterized. - fault in the motor or in the power cables. - the power cables exceed the maximum permissible length. - motor load too high - power unit defective. Fault value (r0949, interpret binary): Bit 0: Phase U Bit 1: Phase V Bit 2: Phase W",
"r": "- check the motor data. - check the motor circuit configuration (star-delta). - check the motor load. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"전류 제어기 설정 불량",
"부하가 인피드·모터 정격에 비해 큼",
"라인 리액터 누락·형식 불일치",
"전원 케이블 단락·지락",
"파워유닛 결함"
],
"steps": [
"전류 제어기 설정을 확인하고 필요 시 자동 설정(p0340=2, p3410=5)을 수행합니다.",
"부하를 줄이거나 용량이 큰 유닛을 검토합니다.",
"라인 리액터 연결과 형식을 확인합니다.",
"전원 케이블 단락·지락을 확인합니다.",
"반복되면 파워유닛 교체를 검토합니다."
],
"tia": "Startdrive → A30031/A30032/A30033(상별 전류제한), r0069.",
"params": [
"p0340",
"p3410",
"r0069"
],
"detail": 1
},
{
"id": "drive-f30021",
"cat": "drive",
"type": "fault",
"codes": [
"F30021",
"30021"
],
"title": "전력부: 지락",
"en": "Power unit: Ground fault",
"sub": "G120C · S120 · S210 · V90",
"meaning": "세 상 전류의 합으로 지락을 감지했습니다. 임계값은 p0287입니다.",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30021",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 730
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2621
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 621
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 324
}
],
"per": {
"s120": {
"t": "Power unit: Ground fault",
"pg": 2621,
"c": "The Power unit has detected a ground fault. Possible causes: - ground fault in the power cables. - Ground fault at the motor. - CT defective. - when the brake closes, this causes the hardware DC current monitoring to respond. - short-circuit at the braking resistor. - the closed-loop circulating current control for devices connected in parallel (r0108.15 = 1) is either too slow or has been set too fast. Note: For power units, a ground fault is also emulated in r3113.5. Fault value (r0949, interpret decimal): 0: - the hardware DC current monitoring has responded. - short-circuit at the braking resistor. > 0: Absolute value, total current amplitude [20479 = r0209 * 1.4142].",
"r": "- check the power cable connections. - check the motor. - check the CT. - check the cables and contacts of the brake connection (a wire is possibly broken). - check the braking resistor. For parallel switching devices (r0108.15 = 1) the following additionally applies: - check the ground fault monitoring thresholds (p0287). - check the setting of the closed-loop circulating current control (p7036, p7037). See also: p0287 (Ground fault monitoring thresholds)",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Drive: ground fault",
"pg": 621,
"c": "The drive has detected a ground fault. Possible causes: - ground fault in the power cables. - ground fault at the motor. - when the brake closes, this causes the hardware DC current monitoring to respond. - short-circuit at the braking resistor. Fault value (r0949, interpret decimal): 0: - the hardware DC current monitoring has responded. - short-circuit at the braking resistor. > 0: Absolute value summation current amplitude.",
"r": "- check the power cable connections. - check the motor. - check the cables and contacts of the brake connection (a wire is possibly broken). - check the braking resistor.",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Ground fault",
"pg": 324,
"c": "Power unit has detected a ground fault. • Ground fault in the power cables. • Winding fault or ground fault at the motor. Cause",
"r": "• Check the power cable connections. • Check the motor. SINAMICS V90, SIMOTICS S-1FL6 Operating Instructions, 05/2022, A5E37208830-010 Diagnostics 12.2 List of faults and alarms Remedy",
"cls": "Ground fault/inter-phase short-circuit detected (7)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: Ground fault",
"pg": 730,
"c": "The power has detected a ground fault. Possible causes: - ground fault in the power cables. - ground fault at the motor. - CT defective. - when the brake closes, this causes the hardware DC current monitoring to respond. - short-circuit at the braking resistor. Fault value (r0949, interpret decimal): 0: - the hardware DC current monitoring has responded. - short-circuit at the braking resistor. > 0: Absolute value, summation current [32767 = 271 % rated current].",
"r": "- check the power cable connections. - check the motor. - check the CT. - check the cables and contacts of the brake connection (a wire is possibly broken). - check the braking resistor. See also: p0287 (Ground fault monitoring thresholds)",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"모터 케이블 절연 손상",
"모터 권선 지락",
"제동저항·브레이크 배선 단락",
"전류 센서 결함"
],
"steps": [
"전원 차단·방전 확인 후 모터와 케이블 절연을 자격자가 측정합니다.",
"제동저항과 브레이크 케이블을 확인합니다.",
"p0287 임계값이 실제와 맞는지 확인합니다.",
"절연 양호한데 반복되면 파워유닛 전류 센서를 의심합니다."
],
"tia": "Startdrive → r0069[6] (상 전류 합), p0287.",
"params": [
"r0069",
"p0287"
],
"detail": 1
},
{
"id": "drive-f30022",
"cat": "drive",
"type": "fault",
"codes": [
"F30022",
"30022"
],
"title": "전력부: U_ce 감시",
"en": "Power unit: Monitoring U_ce",
"sub": "G120C · S120",
"meaning": "IGBT 포화전압 감시(UCE)가 동작했습니다. 파워유닛 결함 가능성이 큽니다.",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30022",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 730
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2622
}
],
"per": {
"s120": {
"t": "Power unit: Monitoring U_ce",
"pg": 2622,
"c": "In the power unit, the monitoring of the collector-emitter voltage (U_ce) of the semiconductor has responded. Possible causes: - fiber-optic cable interrupted. - power supply of the IGBT gating module missing. - short-circuit at the power unit output. - defective semiconductor in the power unit. Fault value (r0949, interpret binary): Bit 0: Short-circuit in phase U Bit 1: Short circuit in phase V Bit 2: Short-circuit in phase W Bit 3: Light transmitter enable defective Bit 4: U_ce group fault signal interrupted See also: r0949 (Fault value)",
"r": "- check the fiber-optic cable and if required, replace. - check the power supply of the IGBT gating module (24 V). - check the power cable connections. - select the defective semiconductor and replace.",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s120"
},
"g120c": {
"t": "Power unit: Monitoring U_ce",
"pg": 730,
"c": "In the power unit, the monitoring of the collector-emitter voltage (U_ce) of the semiconductor has responded. Possible causes: - fiber-optic cable interrupted. - power supply of the IGBT gating module missing. - short-circuit at the power unit output. - defective semiconductor in the power unit. Fault value (r0949, interpret binary): Bit 0: Short-circuit in phase U Bit 1: Short circuit in phase V Bit 2: Short-circuit in phase W Bit 3: Light transmitter enable defective Bit 4: U_ce group fault signal interrupted See also: r0949 (Fault value)",
"r": "- check the fiber-optic cable and if required, replace. - check the power supply of the IGBT gating module (24 V). - check the power cable connections. - select the defective semiconductor and replace.",
"cls": "Ground fault / inter-phase short-circuit detected (7)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30024",
"cat": "drive",
"type": "fault",
"codes": [
"F30024",
"30024"
],
"title": "전력부: 열 모델 과열",
"en": "Power unit: Overtemperature thermal model",
"sub": "G120C · S120 · S210",
"meaning": "파워유닛 열 모델 계산값이 한계를 넘었습니다. 부하 사이클과 주변온도를 확인합니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30024",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 731
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2622
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 621
}
],
"per": {
"s120": {
"t": "Power unit: Overtemperature thermal model",
"pg": 2622,
"c": "The temperature difference between the heat sink and chip has exceeded the permissible limit value. - the permissible load duty cycle was not maintained. - insufficient cooling, fan failure. - overload. - ambient temperature too high. - pulse frequency too high. See also: r0037",
"r": "- adapt the load duty cycle. - check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Overtemperature thermal model",
"pg": 621,
"c": "The temperature difference between the heat sink and chip has exceeded the permissible limit value. - the permissible load duty cycle was not maintained. - insufficient cooling, fan failure. - overload. - ambient temperature too high. - pulse frequency too high. See also: r0037 (Drive temperatures) Faults and alarms 17.2 List of faults and alarms",
"r": "- adapt the load duty cycle. - check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Power unit: Overtemperature thermal model",
"pg": 731,
"c": "The temperature difference between the heat sink and chip has exceeded the permissible limit value. - the permissible load duty cycle was not maintained. - Insufficient cooling, fan failure. - Overload. - Ambient temperature too high. - pulse frequency too high. See also: r0037 (Power unit temperatures)",
"r": "- adapt the load duty cycle. - Check whether the fan is running. - Check the fan elements. - Check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency. - if DC braking is active: reduce braking current (p1232).",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30025",
"cat": "drive",
"type": "fault",
"codes": [
"F30025",
"30025"
],
"title": "전력부: 칩 과열",
"en": "Power unit: Chip overtemperature",
"sub": "G120C · S120 · S210",
"meaning": "반도체 칩 온도가 허용치를 넘었습니다. 방열판과 칩의 온도차(r0949)가 큽니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30025",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 731
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2623
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 622
}
],
"per": {
"s120": {
"t": "Power unit: Chip overtemperature",
"pg": 2623,
"c": "The chip temperature of the semiconductor has exceeded the permissible limit value. - the permissible load duty cycle was not maintained. - insufficient cooling, fan failure. - overload. - ambient temperature too high. - pulse frequency too high. Fault value (r0949, interpret decimal): Temperature difference between the heat sink and chip [0.01 °C].",
"r": "- adapt the load duty cycle. - check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency. Notice: This fault can only be acknowledged after this alarm threshold for alarm A05001 has been undershot. See also: r0037",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Chip overtemperature",
"pg": 622,
"c": "The chip temperature of the semiconductor has exceeded the permissible limit value. - the permissible load duty cycle was not maintained. - insufficient cooling, fan failure. - overload. - ambient temperature too high. - pulse frequency too high. Fault value (r0949, interpret decimal): Temperature difference between the heat sink and chip [0.01 °C].",
"r": "- adapt the load duty cycle. - check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency. Notice: This fault can only be acknowledged after the alarm threshold for alarm A05001 has been undershot. See also: r0037 (Drive temperatures)",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Power unit: Chip overtemperature",
"pg": 731,
"c": "The chip temperature of the semiconductor has exceeded the permissible limit value. - the permissible load duty cycle was not maintained. - Insufficient cooling, fan failure. - Overload. - Ambient temperature too high. - pulse frequency too high. Fault value (r0949, interpret decimal): Temperature difference between the heat sink and chip [0.01 °C].",
"r": "- adapt the load duty cycle. - Check whether the fan is running. - Check the fan elements. - Check whether the ambient temperature is in the permissible range. - check the motor load. - reduce the pulse frequency if this is higher than the rated pulse frequency. Notice: This fault can only be acknowledged after the alarm threshold for alarm A05001 has been undershot. See also: r0037 (Power unit temperatures)",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"허용 부하 듀티 미준수",
"냉각 부족·팬 고장",
"과부하",
"주변 온도가 높음",
"펄스 주파수가 정격보다 높음"
],
"steps": [
"부하 듀티 사이클을 실제 공정에 맞게 조정합니다.",
"팬과 냉각 경로를 확인합니다.",
"주변 온도와 모터 부하를 확인합니다.",
"펄스 주파수가 정격보다 높으면 낮춥니다.",
"경고 A05001 임계 아래로 내려가야 리셋됩니다."
],
"tia": "Startdrive → r0037, p1800(펄스 주파수).",
"params": [
"r0037",
"p1800"
],
"detail": 1
},
{
"id": "drive-f30027",
"cat": "drive",
"type": "fault",
"codes": [
"F30027",
"30027"
],
"title": "전력부: DC링크 초기충전 시간 초과",
"en": "Power unit: Precharging DC link time monitoring",
"sub": "G120C · S120 · S210 · V90",
"meaning": "전원 투입 후 정해진 시간 안에 DC링크가 초기충전(precharging)되지 못했습니다. 인피드·파워유닛이 DC링크 전압을 만들지 못한 상태입니다.",
"cls": "Infeed faulted (13)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30027",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 732
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2624
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 622
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 325
}
],
"per": {
"s120": {
"t": "Power unit: Precharging DC link time monitoring",
"pg": 2624,
"c": "The power unit DC link was not able to be pre-charged within the expected time. 1) There is no line supply voltage connected. 2) The line contactor/line side switch has not been closed. 3) The line supply voltage is too low. 4) Line supply voltage incorrectly set (p0210). 5) The pre-charging resistors are overheated as there were too many pre-charging operations per time unit. 6) The pre-charging resistors are overheated as the DC link capacitance is too high. 7) The pre-charging resistors are overheated because when there is no \"ready for operation\" (r0863.0) of the infeed unit, power is taken from the DC link. 8) The pre-charging resistors are overheated as the line contactor was closed during the DC link fast discharge through the Braking Module. 9) The DC link has either a ground fault or a short-circuit. 10) The pre-charging circuit is possibly defective (only for chassis units). 11) Infeed is defective and/or fuse has ruptured in the Motor Module (only Booksize units). Fault value (r0949, interpret binary): yyyyxxxx hex: yyyy = power unit state 0: Fault status (wait for OFF and fault acknowledgement). 1: Restart inhibit (wait for OFF). 2: Overvoltage condition detected -> cha",
"r": "In general: - check the line supply voltage at the input terminals. - check the line supply voltage setting (p0210). For booksize drive units, the following applies: - wait (approx. 8 minutes) until the pre-charging resistors have cooled down. For this purpose, preferably disconnect the infeed unit from the line supply. Re 5): - carefully observe the permissible pre-charging frequency (refer to the appropriate Equipment Manual). Re 6): - check the total capacitance of the DC link and reduce in accordance with the maximum permissible DC-link capacitance if necessary (refer to the appropriate Equipment Manual) Re 7): - interconnect the ready-for-operation signal from the infeed unit (r0863.0) in the enable logic of the drives connected to this DC link Re 8): - check the connections of the external line contactor. The line contactor must be open during DC-link fast discharge. Re 9): - check the DC link for ground faults or short circuits. Re 11): - Check the DC link voltage of the infeed (r0070) and Motor Modules (r0070). If the DC link voltage generated by the infeed (or external) is not displayed for the Motor Modules (r0070), then a fuse has ruptured in the Motor Module. See also: ",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Precharging DC link time monitoring",
"pg": 622,
"c": "The power unit DC link was not able to be precharged within the expected time. 1) There is no line supply voltage connected. 2) The line contactor/line side switch has not been closed. 3) The line supply voltage is too low. 4) Line supply voltage incorrectly set (p0210). 5) The precharging resistors are overheated as there were too many precharging operations per time unit. 6) The precharging resistors are overheated as the DC link capacitance is too high. 7) The precharging resistors are overheated because when there is no \"ready for operation\" (r0863.0) of the infeed unit, power is taken from the DC link. 8) The precharging resistors are overheated as the line contactor was closed during the DC link fast discharge through the Braking Module. 9) The DC link has either a ground fault or a short-circuit. Fault value (r0949, interpret binary): yyyyxxxx hex: yyyy = power unit state 0: Fault status (wait for OFF and fault acknowledgment). 1: Restart inhibit (wait for OFF). 2: Overvoltage condition detected -> change into the fault state. 3: Undervoltage condition detected -> change into the fault state. 4: Wait for bridging contactor to open -> change into the fault state. 5: Wait for ",
"r": "In general: - check the line supply voltage at the input terminals. - check the line supply voltage setting (p0210). For 5): - carefully observe the permissible precharging frequency (refer to the appropriate Manual). For 6): - check the total capacitance of the DC link and reduce in accordance with the maximum permissible DC link capacitance if necessary (refer to the appropriate Manual). For 7): - interconnect the ready-for-operation signal from the infeed unit (r0863.0) in the enable logic of the drives connected to this DC link For 8): - check the connections of the external line contactor. The line contactor must be open during DC link fast discharge. For 9): - check the DC link for ground faults or short circuits. For 11): - check the DC link voltage of the infeed (r0070) and Motor Modules (r0070). If the DC link voltage generated by the infeed (or external) is not displayed for the Motor Modules (r0070), then a fuse has ruptured in the Motor Module. See also: p0210 (Drive unit line supply voltage)",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Precharging DC link time monitoring",
"pg": 325,
"c": "• The power unit DC link was not able to be pre-charged within the expected time. There is no line supply voltage con- nected. • The line contactor/line side switch has not been closed. • The line supply voltage is too low. • The pre-charging resistors are over- heated as there were too many pre- charging operations per time unit • The pre-charging resistors are over- heated as the DC link capacitance is too high. • The pre-charging resistors are over- heated. • The pre-charging resistors are over- heated as the line contactor was closed during the DC link fast dis- charge through the Braking Module. • The DC link has either a ground fault or a short-circuit. • The pre-charging circuit is possibly defective.",
"r": "Check the line supply voltage at the input terminals.",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: Precharging DC link time monitoring",
"pg": 732,
"c": "The power unit DC link was not able to be precharged within the expected time. 1) There is no line supply voltage connected. 2) The line contactor/line side switch has not been closed. 3) The line supply voltage is too low. 4) Line supply voltage incorrectly set (p0210). 5) The precharging resistors are overheated as there were too many precharging operations per time unit. 6) The precharging resistors are overheated as the DC link capacitance is too high. 7) The DC link has either a ground fault or a short-circuit. 8) Precharging circuit may be defective. Fault value (r0949, interpret binary): yyyyxxxx hex: yyyy = power unit state 0: Fault status (wait for OFF and fault acknowledgment). 1: Restart inhibit (wait for OFF). 2: Overvoltage condition detected -> change into the fault state. 3: Undervoltage condition detected -> change into the fault state. 4: Wait for bridging contactor to open -> change into the fault state. 5: Wait for bridging contactor to open -> change into restart inhibit. 6: Commissioning. 7: Ready for precharging. 8: Precharging started, DC link voltage less than the minimum switch-on voltage. 9: Precharging, DC link voltage end of precharging still not detecte",
"r": "In general: - check the line supply voltage at the input terminals. - check the line supply voltage setting (p0210). - wait until the precharging resistors have cooled down. For this purpose, preferably disconnect the infeed unit from the line supply. For 5): - carefully observe the permissible precharging frequency (refer to the appropriate Equipment Manual). For 6): - check the capacitance of the DC link and, if necessary, reduce it in accordance with the maximum permissible DC link capacitance (see relevant Equipment Manual). For 7): - check the DC link for a ground fault or short circuit. See also: p0210 (Drive unit line supply voltage)",
"cls": "Infeed faulted (13)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"입력 전원이 연결되지 않음",
"라인 접촉기·입력 차단기가 닫히지 않음",
"입력 전압이 너무 낮음",
"전원 전압 설정(p0210)이 실제와 다름",
"단위시간당 초기충전 횟수가 많아 프리차징 저항 과열",
"DC링크 용량이 커서 저항이 과열",
"DC링크 지락 또는 단락",
"프리차징 회로 결함"
],
"steps": [
"입력 단자에서 3상 전압을 확인합니다(활선은 자격자).",
"p0210 전원 전압 설정이 실제 명판 전압과 같은지 확인합니다.",
"라인 접촉기·차단기 투입 시퀀스와 보조접점을 확인합니다.",
"프리차징 저항이 뜨거우면 식을 때까지 기다린 뒤(북사이즈는 약 8분) 재투입합니다.",
"반복된다면 DC링크 지락·단락과 프리차징 회로를 점검합니다."
],
"tia": "Startdrive → r0949(2진 표시: yyyy=파워유닛 상태, xxxx=원인), p0210, r0070(DC링크 전압).",
"params": [
"r0949",
"p0210",
"p0857",
"r0070"
],
"warn": "프리차징 저항은 뜨거울 수 있습니다. 전원 차단과 냉각을 확인한 뒤 작업하세요.",
"detail": 1
},
{
"id": "drive-f30035",
"cat": "drive",
"type": "fault",
"codes": [
"F30035",
"30035"
],
"title": "전력부: 흡기 과열",
"en": "Power unit: Air intake overtemperature",
"sub": "G120C · S120",
"meaning": "파워유닛 흡기 온도가 높습니다. 캐비닛 환기와 주변 온도를 확인합니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30035",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 735
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2627
}
],
"per": {
"s120": {
"t": "Power unit: Air intake overtemperature",
"pg": 2627,
"c": "The air intake in the power unit has exceeded the permissible temperature limit. For air-cooled power units, the temperature limit is at 55 °C. - ambient temperature too high. - insufficient cooling, fan failure. Fault value (r0949, interpret decimal): Temperature [0.01 °C].",
"r": "- check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. Notice: This fault can only be acknowledged after this alarm threshold for alarm A05002 has been undershot.",
"cls": "Power electronics faulted (5)",
"rx": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Air intake overtemperature",
"pg": 735,
"c": "The air intake in the power unit has exceeded the permissible temperature limit. For air-cooled power units, the temperature limit is at 55 °C. - Ambient temperature too high. - Insufficient cooling, fan failure. Fault value (r0949, interpret decimal): Temperature [0.01 °C].",
"r": "- Check whether the fan is running. - Check the fan elements. - check whether the ambient temperature is in the permissible range. Notice: This fault can only be acknowledged after the alarm threshold for alarm A05002 has been undershot.",
"cls": "Power electronics faulted (5)",
"rx": "OFF1 (OFF2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30036",
"cat": "drive",
"type": "fault",
"codes": [
"F30036",
"30036"
],
"title": "전력부: 내부 과열",
"en": "Power unit: Internal overtemperature",
"sub": "G120C · S120 · S210 · V90",
"meaning": "컨버터 내부 온도가 허용치를 넘었습니다. 냉각 부족·과부하·높은 주변온도가 원인입니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30036",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 736
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2627
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 625
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 325
}
],
"per": {
"s120": {
"t": "Power unit: Internal overtemperature",
"pg": 2627,
"c": "The temperature inside the drive converter has exceeded the permissible temperature limit. - insufficient cooling, fan failure. - overload. - ambient temperature too high. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. Notice: This fault can only be acknowledged once the permissible temperature limit minus 5 K has been fallen below.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Internal overtemperature",
"pg": 625,
"c": "The temperature inside the converter has exceeded the permissible limit value. - insufficient cooling, fan failure. - overload. - ambient temperature too high. Fault value (r0949, interpret binary): Bit 0 = 1: Overtemperature in the control electronics area. Bit 1 = 1: Overtemperature in the power electronics area. Bit 2 = 1: Overtemperature in the processor area. Bit 3 = 1: Overtemperature in the processor area. Bit 4 = 1: Overtemperature when the internal fan is defective. Bit 5 = 1: Intake air overtemperature.",
"r": "- check the internal fan. - check the fan elements. - check whether the ambient temperature is in the permissible range. Notice: This fault can only be acknowledged once the permissible temperature limit minus 5 K has been fallen below.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"v90": {
"t": "Internal overtemperature",
"pg": 325,
"c": "The temperature inside the drive convert- er has exceeded the permissible tempera- ture limit. • Insufficient cooling, fan failure. • Overload. • Surrounding temperature too high.",
"r": "• Check whether the fan is running. • Check the fan elements. • Check whether the surrounding tempera- ture is in the permissible range. Notice: This fault can only be acknowledged once the permissible temperature limit minus 5 K has been fallen below.",
"cls": "Power electron- ics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
},
"g120c": {
"t": "Power unit: Internal overtemperature",
"pg": 736,
"c": "The temperature inside the drive converter has exceeded the permissible temperature limit. - Insufficient cooling, fan failure. - Overload. - Ambient temperature too high. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- Check whether the fan is running. - Check the fan elements. - Check whether the ambient temperature is in the permissible range. Notice: This fault can only be acknowledged once the permissible temperature limit minus 5 K has been fallen below.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"팬 정지 또는 냉각 경로 막힘",
"과부하",
"주변 온도가 높음"
],
"steps": [
"팬이 도는지, 팬 블레이드와 필터를 확인합니다.",
"주변 온도가 허용 범위인지 측정합니다.",
"부하율을 확인합니다.",
"허용 온도보다 5K 낮아져야 리셋됩니다. 식힌 뒤 확인합니다."
],
"tia": "Startdrive → r0037(온도), 팬 운전시간 r0250대.",
"params": [
"r0037"
],
"detail": 1
},
{
"id": "drive-f30037",
"cat": "drive",
"type": "fault",
"codes": [
"F30037",
"30037"
],
"title": "전력부: 정류부 과열",
"en": "Power unit: Rectifier overtemperature",
"sub": "G120C · S120",
"meaning": "정류부(입력 정류 다이오드) 온도가 한계를 넘었습니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30037",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 736
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2628
}
],
"per": {
"s120": {
"t": "Power unit: Rectifier overtemperature",
"pg": 2628,
"c": "The temperature in the rectifier of the power unit has exceeded the permissible temperature limit. - insufficient cooling, fan failure. - overload. - ambient temperature too high. - line supply phase failure. Fault value (r0949, interpret decimal): Temperature [0.01 °C].",
"r": "- check whether the fan is running. - check the fan elements. - check whether the ambient temperature is in the permissible range. - check the motor load. - check the line supply phases. Notice: This fault can only be acknowledged after this alarm threshold for alarm A05004 has been undershot.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Rectifier overtemperature",
"pg": 736,
"c": "The temperature in the rectifier of the power unit has exceeded the permissible temperature limit. - Insufficient cooling, fan failure. - Overload. - Ambient temperature too high. - line supply phase failure. Fault value (r0949, interpret decimal): Temperature [0.01 °C].",
"r": "- Check whether the fan is running. - Check the fan elements. - Check whether the ambient temperature is in the permissible range. - check the motor load. - check the line supply phases. Notice: This fault can only be acknowledged after the alarm threshold for alarm A05004 has been undershot.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30050",
"cat": "drive",
"type": "fault",
"codes": [
"F30050",
"30050"
],
"title": "전력부: 24V 공급 과전압",
"en": "Power unit: 24 V supply overvoltage",
"sub": "S120 · S210 · V90",
"meaning": "24V 제어전원이 허용치를 넘었습니다(V90 등). 전원 장치 출력을 확인합니다.",
"cls": "Supply voltage fault (undervoltage) (3)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"s120",
"s210",
"v90"
],
"fam": "power",
"slug": "f30050",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2634
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 627
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 325
}
],
"per": {
"s120": {
"t": "Power unit: 24 V supply overvoltage",
"pg": 2634,
"c": "The voltage monitor signals an overvoltage fault on the module.",
"r": "- check the 24 V power supply. - replace the module if necessary.",
"cls": "Supply voltage fault (undervoltage) (3)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s120"
},
"s210": {
"t": "Power unit: 24 V supply overvoltage",
"pg": 627,
"c": "The voltage monitor signals an overvoltage fault on the module.",
"r": "- check the 24 V power supply. - replace the module if necessary.",
"cls": "Supply voltage fault (overvoltage) (3)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s210"
},
"v90": {
"t": "24 V supply overvoltage",
"pg": 325,
"c": "The voltage monitor signals an overvolt- age fault on the module.",
"r": "• Check the 24 V power supply. • Replace the module if necessary.",
"cls": "Supply voltage fault (undervoltage) (3)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f30051",
"cat": "drive",
"type": "fault",
"codes": [
"F30051",
"30051"
],
"title": "전력부: 모터 홀드 브레이크 단락",
"en": "Power unit: Motor holding brake short circuit detected",
"sub": "G120C · S120 · S210",
"meaning": "모터 홀드 브레이크 코일·배선 단락이 검출됐습니다.",
"cls": "External measured value / signal state outside the permissible range (16)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30051",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 737
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2634
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 627
}
],
"per": {
"s120": {
"t": "Power unit: Motor holding brake short circuit detected",
"pg": 2634,
"c": "A short-circuit at the motor holding brake terminals has been detected. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- check the motor holding brake for a short-circuit. - check the connection and cable for the motor holding brake.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Motor holding brake short circuit detected",
"pg": 627,
"c": "A short-circuit at the motor holding brake terminals has been detected. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- check the motor holding brake for a short-circuit. - check the connection and cable for the motor holding brake.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Power unit: Motor holding brake short circuit detected",
"pg": 737,
"c": "A short-circuit at the motor holding brake terminals has been detected. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- check the motor holding brake for a short-circuit. - check the connection and cable for the motor holding brake.",
"cls": "External measured value / signal state outside the permissible range (16)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30052",
"cat": "drive",
"type": "fault",
"codes": [
"F30052",
"30052"
],
"title": "전력부: EEPROM 데이터 오류",
"en": "EEPROM data error",
"sub": "G120C · S120 · S210",
"meaning": "파워유닛 EEPROM 데이터가 손상됐습니다. 교체 또는 기술지원이 필요합니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30052",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 737
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2634
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 627
}
],
"per": {
"s120": {
"t": "EEPROM data error",
"pg": 2634,
"c": "EEPROM data error of the power unit module. Fault value (r0949, interpret decimal): 0, 2, 3, 4: The EEPROM data read in from the power unit module are incorrect. 1: EEPROM data is not compatible to the firmware of the power unit application. Additional values: Only for internal Siemens troubleshooting.",
"r": "Re fault value = 0, 2, 3, 4: Replace the power unit module or update the EEPROM data. For fault value = 1: The following applies for CU31x and CUA31: Update the firmware \\SIEMENS\\SINAMICS\\CODE\\SAC\\cu31xi.ufw (cua31.ufw)",
"cls": "Hardware / software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s120"
},
"s210": {
"t": "EEPROM data error",
"pg": 627,
"c": "EEPROM data error of the power unit module. Fault value (r0949, interpret decimal): 0, 2, 3, 4: The EEPROM data read in from the power unit module are incorrect. 1: EEPROM data is not compatible to the firmware of the power unit application. Additional values: Only for internal Siemens troubleshooting.",
"r": "For fault value = 0, 2, 3, 4: Replace the power unit module or update the EEPROM data. For fault value = 1: The following applies for CU31x and CUA31: Update the firmware \\SIEMENS\\SINAMICS\\CODE\\SAC\\cu31xi.ufw (cua31.ufw)",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "EEPROM data error",
"pg": 737,
"c": "EEPROM data error of the power unit module. Fault value (r0949, interpret decimal): 0, 2, 3, 4: The EEPROM data read in from the power unit module is inconsistent. 1: EEPROM data is not compatible to the firmware of the Control Unit.",
"r": "Replace power unit module.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30055",
"cat": "drive",
"type": "fault",
"codes": [
"F30055",
"30055"
],
"title": "전력부: 제동 초퍼 과전류",
"en": "Power unit: Braking chopper overcurrent",
"sub": "G120C · S120 · S210",
"meaning": "제동 초퍼 전류가 한계를 넘었습니다. 제동저항 값·배선을 확인합니다.",
"cls": "Braking Module faulted (14)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30055",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 738
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2635
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 628
}
],
"per": {
"s120": {
"t": "Power unit: Braking chopper overcurrent",
"pg": 2635,
"c": "An overcurrent condition has occurred in the braking chopper.",
"r": "- check whether the braking resistor has a short circuit. - for an external braking resistor, check whether the resistor may have been dimensioned too small. Note: The braking chopper is only enabled again at pulse enable after the fault has been acknowledged.",
"cls": "Braking Module faulted (14)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: Braking chopper overcurrent",
"pg": 628,
"c": "An overcurrent condition has occurred in the braking chopper.",
"r": "- check whether the braking resistor has a short circuit. - for an external braking resistor, check whether the resistor may have been dimensioned too small. Note: The braking chopper is only enabled again at pulse enable after the fault has been acknowledged.",
"cls": "Braking Module faulted (14)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Power unit: Braking chopper overcurrent",
"pg": 738,
"c": "An overcurrent condition has occurred in the braking chopper.",
"r": "- check whether the braking resistor has a short circuit. - for an external braking resistor, check whether the resistor may have been dimensioned too small. Note: The braking chopper is only enabled again at pulse enable after the fault has been acknowledged.",
"cls": "Braking Module faulted (14)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30059",
"cat": "drive",
"type": "fault",
"codes": [
"F30059",
"30059"
],
"title": "전력부: 내부 팬 고장",
"en": "Power unit: Internal fan faulty",
"sub": "G120C · S120",
"meaning": "파워유닛 내부 팬이 돌지 않거나 속도가 낮습니다.",
"cls": "Auxiliary unit faulted (20)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30059",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 738
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2636
}
],
"per": {
"s120": {
"t": "Power unit: Internal fan faulty",
"pg": 2636,
"c": "The internal power unit fan has failed and is possibly defective.",
"r": "Check the internal fan and replace if necessary.",
"cls": "Auxiliary unit faulted (20)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Internal fan faulty",
"pg": 738,
"c": "The internal power unit fan has failed and is possibly defective.",
"r": "Check the internal fan and replace if necessary.",
"cls": "Auxiliary unit faulted (20)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30068",
"cat": "drive",
"type": "fault",
"codes": [
"F30068",
"30068"
],
"title": "전력부: 방열판 저온",
"en": "Power unit: undertemperature inverter heat sink",
"sub": "G120C · S210",
"meaning": "방열판 온도가 너무 낮습니다. 결로·저온 환경을 확인합니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s210"
],
"fam": "power",
"slug": "f30068",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 738
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 628
}
],
"per": {
"s210": {
"t": "Power unit: undertemperature inverter heat sink",
"pg": 628,
"c": "The actual inverter heat sink temperature is below the permissible minimum value. Possible causes: - the power unit is being operated at an ambient temperature that lies below the permissible range. - the temperature sensor evaluation is defective. Fault value (r0949, interpret decimal): Inverter heat sink temperature [0.1 °C].",
"r": "- ensure that higher ambient temperatures prevail. - replace the power unit.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Power unit: undertemperature inverter heat sink",
"pg": 738,
"c": "The actual inverter heat sink temperature is below the permissible minimum value. Possible causes: - the power unit is being operated at an ambient temperature that lies below the permissible range. - the temperature sensor evaluation is defective. Fault value (r0949, interpret decimal): inverter heat sink temperature [0.1 °C].",
"r": "- ensure that higher ambient temperatures prevail. - replace the power unit.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30071",
"cat": "drive",
"type": "fault",
"codes": [
"F30071",
"30071"
],
"title": "전력모듈 실제값 미수신",
"en": "No new actual values received from the Power Module",
"sub": "G120C · S120",
"meaning": "파워모듈에서 새 실제값이 오지 않습니다. CU-PM 통신을 확인합니다.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30071",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 739
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2637
}
],
"per": {
"s120": {
"t": "No new actual values received from the power unit",
"pg": 2637,
"c": "The number of actual value telegrams from the power unit module that have failed has exceeded the permissible number.",
"r": "Check the interface (adjustment and locking) to the power unit module.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "No new actual values received from the Power Module",
"pg": 739,
"c": "More than one actual value telegram from the power unit module has failed.",
"r": "Check the interface (adjustment and locking) to the power unit module.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30072",
"cat": "drive",
"type": "fault",
"codes": [
"F30072",
"30072"
],
"title": "설정값을 파워모듈로 전달할 수 없음",
"en": "Setpoints can no longer be transferred to the Power Module",
"sub": "G120C · S120",
"meaning": "CU와 파워모듈 사이 전송이 끊겼습니다.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30072",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 739
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2638
}
],
"per": {
"s120": {
"t": "Setpoints are no longer being transferred to the power unit",
"pg": 2638,
"c": "The following applies for CU31x and CUA31: More than one setpoint telegram was not able to be transferred to the power unit module.",
"r": "The following applies for CU31x and CUA31: Check the interface (adjustment and locking) to the power unit module.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Setpoints can no longer be transferred to the Power Module",
"pg": 739,
"c": "More than one setpoint telegram was not able to be transferred to the power unit module.",
"r": "Check the interface (adjustment and locking) to the power unit module.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30074",
"cat": "drive",
"type": "fault",
"codes": [
"F30074",
"30074"
],
"title": "CU-PM 통신 오류",
"en": "Communication error between the Control Unit and Power Module",
"sub": "G120C · S120",
"meaning": "컨트롤유닛(CU)과 파워모듈(PM) 사이 내부 통신이 끊겼습니다. CU가 빠졌거나 잘못 장착된 경우가 많습니다.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30074",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 739
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2638
}
],
"per": {
"s120": {
"t": "Communication error between the Control Unit and Power Module",
"pg": 2638,
"c": "Communications between the Control Unit (CU) and Power Module (PM) via the interface no longer possible. The CU may have been withdrawn or is incorrectly inserted. Fault value (r0949, interpret hexadecimal): 0 hex: - a Control Unit with external 24 V supply was withdrawn from the Power Module during operation. - with the Power Module switched off, the external 24 V supply for the Control unit was interrupted for some time. 1 hex: The Control Unit was withdrawn from the Power Module during operation, although the encoderless safe motion monitoring functions are enabled. This is not supported. After re-inserting the Control Unit in operation, communications to the Power Module no longer possible. 20A hex: The Control Unit was inserted on a Power Module, which has another code number. 20B hex: The Control Unit was inserted on a Power Module, which although it has the same code number, has a different serial number. 601 hex: The Control Unit was inserted on a Power Module, whose power/performance class (chassis unit) is not supported.",
"r": "Reinsert the Control Unit (CU) or the Control Unit adapter (CUAxx) onto the original Power Module and continue operation. If required, carry out a POWER ON for the CU and/or the CUA.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Communication error between the Control Unit and Power Module",
"pg": 739,
"c": "Communications between the Control Unit (CU) and Power Module (PM) via the interface no longer possible. The CU may have been withdrawn or is incorrectly inserted. Fault value (r0949, interpret hexadecimal): 0 hex: - a Control Unit with external 24 V supply was withdrawn from the Power Module during operation. - with the Power Module switched off, the external 24 V supply for the Control Unit was interrupted for some time. 1 hex: The Control Unit was withdrawn from the Power Module during operation, although the encoderless safe motion monitoring functions are enabled. This is not supported. After re-inserting the Control Unit in operation, communications to the Power Module no longer possible. 20A hex: The Control Unit was inserted on a Power Module, which has another code number. 20B hex: The Control Unit was inserted on a Power Module, which although it has the same code number, has a different serial number. The Control Unit executes an automatic warm restart to accept the new calibration data.",
"r": "For fault value = 0 and 20A hex: Insert the Control Unit on an appropriate Power Module and continue operation. If required, carry out a POWER ON of the Control Unit. For fault value = 1 hex: Carry out a POWER ON of the Control Unit.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": [],
"causes": [
"운전 중 CU가 PM에서 분리됨",
"PM 전원이 꺼진 상태에서 CU 24V가 끊김",
"CU-CUA 접점 불량"
],
"steps": [
"CU(또는 CUA 어댑터)를 원래 파워모듈에 다시 장착합니다.",
"필요 시 CU와 CUA의 전원을 재투입(POWER ON)합니다.",
"장착 상태와 접점을 확인합니다."
],
"tia": "Startdrive → 구성/토폴로지 진단, r0949(16진).",
"params": [
"r0949"
],
"detail": 1
},
{
"id": "drive-f30075",
"cat": "drive",
"type": "fault",
"codes": [
"F30075",
"30075"
],
"title": "파워유닛 구성 실패",
"en": "Configuration of the power unit unsuccessful",
"sub": "G120C · S120 · S210",
"meaning": "파워유닛 구성(설정)이 완료되지 않았습니다. 설정을 다시 내려받습니다.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30075",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 739
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2639
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 628
}
],
"per": {
"s120": {
"t": "Configuration of the power unit unsuccessful",
"pg": 2639,
"c": "A communication error has occurred while configuring the power unit using the Control Unit. The cause is not clear. Fault value (r0949, interpret decimal): 0: The output filter initialization was unsuccessful. 1: Activation/deactivation of the regenerative feedback functionality was unsuccessful.",
"r": "- acknowledge the fault and continue operation. - if the fault reoccurs, carry out a POWER ON (switch off/on). - if required, replace the power unit.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Configuration of the power unit unsuccessful",
"pg": 628,
"c": "A communication error has occurred while configuring the power unit using the Control Unit. The cause is not clear. Fault value (r0949, interpret decimal): 0: The output filter initialization was unsuccessful. 1: Activation/deactivation of the regenerative feedback functionality was unsuccessful. 2: Activation/deactivation of the chopper function was unsuccessful.",
"r": "- acknowledge the fault and continue operation. - if the fault reoccurs, carry out a POWER ON (switch-off/switch-on). - if required, replace the power unit.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Configuration of the power unit unsuccessful",
"pg": 739,
"c": "A communication error has occurred while configuring the power unit using the Control Unit. The cause is not clear. Fault value (r0949, interpret decimal): 0: The output filter initialization was unsuccessful. 1: Activation/deactivation of the regenerative feedback functionality was unsuccessful.",
"r": "- acknowledge the fault and continue operation. - if the fault reoccurs, carry out a POWER ON (switch-off/switch-on). - if required, replace the power unit.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30080",
"cat": "drive",
"type": "fault",
"codes": [
"F30080",
"30080"
],
"title": "전력부: 전류 상승 과다",
"en": "Power unit: Current increasing too quickly",
"sub": "G120C · S120",
"meaning": "전류가 허용 속도보다 빨리 상승했습니다. 모터 단락·파라미터를 확인합니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30080",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 740
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2639
}
],
"per": {
"s120": {
"t": "Power unit: Current increasing too quickly",
"pg": 2639,
"c": "The power unit has detected an excessive rate of rise in the overvoltage range. - closed-loop control is incorrectly parameterized. - motor has a short-circuit or fault to ground (frame). - U/f operation: Up ramp set too low. - U/f operation: rated current of motor much greater than that of power unit. - infeed: High discharge and post-charging currents for voltage dip. - infeed: High post-charging currents for overload when motoring and DC link voltage dip. - infeed: Short-circuit currents at power-up due to the missing line reactor. - power cables are not correctly connected. - power cables exceed the maximum permissible length. - power unit defective. Additional causes for a parallel switching device (r0108.15 = 1): - a power unit has tripped (powered down) due to a ground fault. - the closed-loop circulating current control is either too slow or has been set too fast. Fault value (r0949, interpret bitwise binary): Bit 0: Phase U. Bit 1: Phase V. Bit 2: Phase W.",
"r": "- check the motor data - if required, carry out commissioning. - check the motor circuit configuration (star-delta) - U/f operation: Increase up ramp. - U/f operation: Check assignment of rated currents of motor and power unit. - infeed: Check the line supply quality. - infeed: Reduce the motor load. - infeed: Correct connection of the line reactor. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit. For a parallel switching device (r0108.15 = 1) the following additionally applies: - check the ground fault monitoring thresholds (p0287). - check the setting of the closed-loop circulating current control (p7036, p7037).",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Current increasing too quickly",
"pg": 740,
"c": "The power unit has detected an excessive rate of rise in the overvoltage range. - closed-loop control is incorrectly parameterized. - motor has a short-circuit or fault to ground (frame). - U/f operation: Up ramp set too low. - U/f operation: rated current of motor much greater than that of power unit. - power cables are not correctly connected. - power cables exceed the maximum permissible length. - power unit defective. Fault value (r0949, interpret bitwise binary): Bit 0: Phase U. Bit 1: Phase V. Bit 2: Phase W.",
"r": "- check the motor data - if required, carry out commissioning. - check the motor circuit configuration (star-delta) - U/f operation: Increase up ramp. - U/f operation: Check assignment of rated currents of motor and power unit. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30081",
"cat": "drive",
"type": "fault",
"codes": [
"F30081",
"30081"
],
"title": "전력부: 스위칭 횟수 과다",
"en": "Power unit: Switching operations too frequent",
"sub": "G120C · S120",
"meaning": "단위시간 스위칭 횟수가 한계를 넘었습니다. 출력 주파수·펄스 주파수를 확인합니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30081",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 740
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2640
}
],
"per": {
"s120": {
"t": "Power unit: Switching operations too frequent",
"pg": 2640,
"c": "The power unit has executed too many switching operations for current limitation. - closed-loop control is incorrectly parameterized. - motor has a short-circuit or fault to ground (frame). - U/f operation: Up ramp set too low. - U/f operation: rated current of motor much greater than that of power unit. - infeed: High discharge and post-charging currents for voltage dip. - infeed: High post-charging currents for overload when motoring and DC link voltage dip. - infeed: Short-circuit currents at power-up due to the missing line reactor. - power cables are not correctly connected. - power cables exceed the maximum permissible length. - power unit defective. Additional causes for a parallel switching device (r0108.15 = 1): - a power unit has tripped (powered down) due to a ground fault. - the closed-loop circulating current control is either too slow or has been set too fast. Fault value (r0949, interpret bitwise binary): Bit 0: Phase U. Bit 1: Phase V. Bit 2: Phase W.",
"r": "- check the motor data - if required, carry out commissioning. - check the motor circuit configuration (star-delta) - U/f operation: Increase up ramp. - U/f operation: Check assignment of rated currents of motor and power unit. - infeed: Check the line supply quality. - infeed: Reduce the motor load. - infeed: Correct connection of the line reactor. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit. For a parallel switching device (r0108.15 = 1) the following additionally applies: - check the ground fault monitoring thresholds (p0287). - check the setting of the closed-loop circulating current control (p7036, p7037).",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Switching operations too frequent",
"pg": 740,
"c": "The power unit has executed too many switching operations for current limitation. - closed-loop control is incorrectly parameterized. - motor has a short-circuit or fault to ground (frame). - U/f operation: Up ramp set too low. - U/f operation: rated current of motor much greater than that of power unit. - power cables are not correctly connected. - power cables exceed the maximum permissible length. - power unit defective. Fault value (r0949, interpret bitwise binary): Bit 0: Phase U. Bit 1: Phase V. Bit 2: Phase W.",
"r": "- check the motor data - if required, carry out commissioning. - check the motor circuit configuration (star-delta) - U/f operation: Increase up ramp. - U/f operation: Check assignment of rated currents of motor and power unit. - check the power cable connections. - check the power cables for short-circuit or ground fault. - check the length of the power cables. - replace power unit.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30105",
"cat": "drive",
"type": "fault",
"codes": [
"F30105",
"30105"
],
"title": "전력부: 실제값 검출 오류",
"en": "PU: Actual value sensing fault",
"sub": "G120C · S120",
"meaning": "전류·전압 실제값 검출에 문제가 있습니다.",
"cls": "Power electronics faulted (5)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30105",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 740
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2640
}
],
"per": {
"s120": {
"t": "PU: Actual value sensing fault",
"pg": 2640,
"c": "At least one incorrect actual value channel was detected on the Power Stack Adapter (PSA). The incorrect actual value channels are displayed in the following diagnostic parameters.",
"r": "Evaluate the diagnostic parameters. If the actual value channel is incorrect, check the components and if required, replace.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "PU: Actual value sensing fault",
"pg": 740,
"c": "At least one incorrect actual value channel was detected on the Power Stack Adapter (PSA). The incorrect actual value channels are displayed in the following diagnostic parameters.",
"r": "Evaluate the diagnostic parameters. If the actual value channel is incorrect, check the components and if required, replace.",
"cls": "Power electronics faulted (5)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30600",
"cat": "drive",
"type": "fault",
"codes": [
"F30600",
"30600"
],
"title": "안전(SI P2): STOP A 동작",
"en": "SI P2: STOP A initiated",
"sub": "G120C · S120 · S210",
"meaning": "해당 드라이브 오브젝트의 안전 감시 채널이 STOP A를 발생시켰습니다. F01600과 짝으로 나타나는 경우가 많습니다.",
"cls": "Safety monitoring channel has identified an error (10)",
"react": "OFF2",
"ack": "STO 해제 후 리셋",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "safe",
"slug": "f30600",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 741
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2641
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 630
}
],
"per": {
"s120": {
"t": "SI P2: STOP A initiated",
"pg": 2641,
"c": "The drive-integrated \"Safety Integrated\" function in monitoring channel 2 has detected a fault and initiated a STOP A (STO via the safety shutdown path of monitoring channel 2). - forced checking procedure of the safety shutdown path of monitoring channel 2 unsuccessful. - subsequent response to fault F30611 (defect in a monitoring channel). Fault value (r0949, interpret decimal): 0: Stop request from the Control Unit. 1005: STO active although STO not selected and there is no internal STOP A present. 1010: STO inactive although STO is selected or an internal STOP A is present. 1011: internal error for STO deselected in monitoring channel 2. 1020: Internal software error in the \"Internal voltage protection\" function. The \"internal voltage protection\" function is withdrawn. A STOP A that cannot be acknowledged is initiated. 9999: Subsequent response to fault F30611.",
"r": "- select Safe Torque Off and de-select again. - carry out a POWER ON (power off/on) for all components. - replace the Motor Module/Hydraulic Module involved. For fault value = 1020: - upgrade the Motor Module/Hydraulic Module software. - replace the Motor Module/Hydraulic Module. For fault value = 9999: - carry out diagnostics for fault F30611. Note: CU: Control Unit MM: Motor Module SI: Safety Integrated STO: Safe Torque Off / SH: Safe standstill",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"s210": {
"t": "SI P2: STO initiated",
"pg": 630,
"c": "The \"Safety Integrated\" function integrated in the drive has identified a fault in monitoring channel 2, and has initiated STO. - forced checking procedure (test stop) of the safety switch-off signal path of monitoring channel 2 unsuccessful. - subsequent response to fault F30611 (defect in a monitoring channel). Fault value (r0949, interpret decimal): 0: Stop request from another monitoring channel. 1005: STO active, although no STO is selected and no stop response with STO is active. 1010: STO inactive, although STO is selected or a stop response with STO is active. 1011: internal error for STO deselected in monitoring channel 2. 9999: Subsequent response to fault F30611.",
"r": "- select Safe Torque Off and deselect again. - carry out a POWER ON (switch-off/switch-on) for all components. - replace drive. For fault value = 9999: - carry out diagnostics for fault F30611. Note: SI: Safety Integrated STO: Safe Torque Off",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "SI P2: STOP A initiated",
"pg": 741,
"c": "The drive-integrated \"Safety Integrated\" function on processor 2 has detected an error and initiated a STOP A. - forced checking procedure (test stop) of the safety switch-off signal path on processor 2 unsuccessful. - subsequent response to fault F30611 (defect in a monitoring channel). Fault value (r0949, interpret decimal): 0: Stop request from processor 1. 1005: Pulses suppressed although STO not selected and there is no internal STOP A present. 1010: Pulses enabled although STO is selected or an internal STOP A is present. 1011: Internal fault for the pulse enable in the Power Module. 9999: Subsequent response to fault F30611.",
"r": "- select Safe Torque Off and de-select again. - Carry out a POWER ON (switch-off/switch-on) for all components. - replace Power Module involved. For fault value = 9999: - carry out diagnostics for fault F30611. Note: PM: Power Module STO: Safe Torque Off",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"d": "g120c"
}
},
"kw": [],
"causes": [
"SI 채널 교차 비교 불일치 후 STOP F 경과",
"STO 선택",
"안전 배선·파라미터 불일치"
],
"steps": [
"F01600/F01611 등 선행 폴트를 먼저 확인합니다.",
"해당 축의 STO 선택 상태와 F-DI를 확인합니다.",
"원인 제거 후 STO를 해제하고 리셋합니다.",
"반복되면 SI 강제 점검(p9659)과 배선을 점검합니다."
],
"tia": "Startdrive → Safety 진단, r9720~r9723.",
"params": [
"p9658",
"p9659"
],
"warn": "안전 기능은 우회하지 않습니다.",
"detail": 1
},
{
"id": "drive-f30611",
"cat": "drive",
"type": "fault",
"codes": [
"F30611",
"30611"
],
"title": "안전(SI P2): 감시채널 결함",
"en": "SI P2: Defect in a monitoring channel",
"sub": "G120C · S120 · S210",
"meaning": "안전 감시 채널 두 곳의 결과가 다릅니다. 전원 재투입 후에도 반복되면 교체·지원 대상입니다.",
"cls": "Safety monitoring channel has identified an error (10)",
"react": "NONE (OFF1, OFF2, OFF3)",
"ack": "IMMEDIATELY (POWER ON)",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "safe",
"slug": "f30611",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 741
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2642
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 630
}
],
"per": {
"s120": {
"t": "SI P2: Defect in a monitoring channel",
"pg": 2642,
"c": "The drive-integrated \"Safety Integrated\" function on processor 2 has detected a fault in the crosswise data comparison between the two monitoring channels and has initiated a STOP F. As a result of this fault, after the parameterized transition has expired (p9858), fault F30600 is output (SI MM: STOP A initiated). Fault value (r0949, interpret decimal): 0: Stop request from the Control Unit. 1 ... 999: Number of the cross-compared data that resulted in this fault. This number is also displayed in r9895. 1: SI monitoring clock cycle (r9780, r9880). 2: SI enable safety functions (p9601, p9801). Crosswise data comparison is only carried out for the supported bits. 3: SI SGE changeover tolerance time (p9650, p9850). 4: SI transition period STOP F to STOP A (p9658, p9858). 5: SI enable Safe Brake Control (p9602, p9802). 6: SI Motion enable, safety-relevant functions (p9501, internal value). 7: SI delay time of STO for Safe Stop 1 (p9652, p9852). 8: SI PROFIsafe address (p9610, p9810). 9: SI debounce time for STO/SBC/SS1 (MM) (p9651, p9851). 10: SI delay time for initiating STO for ESR (p9697, p9897). 11: SI Safe Brake Adapter mode, BICO interconnection (p9621, p9821). 12: SI Safe Brake ",
"r": "Re fault value = 1 ... 5 and 7 ... 999: - check the cross data comparison that resulted in a STOP F. - carry out a POWER ON (power off/on) for all components. - upgrade the Motor Module software. - upgrade the Control Unit software. For fault value = 6: - carry out a POWER ON (power off/on) for all components. - upgrade the Motor Module software. - upgrade the Control Unit software. For fault value = 1000: - check the wiring of the safety-relevant inputs (SGE) on the Control Unit (contact problems). - PROFIsafe: Remove contact problems/faults at the PROFIBUS master/PROFINET controller. - check the wiring of the failsafe inputs at the TM54F (contact problems). - check the tolerance time F-DI changeover and if required, increase the value (p9650/p9850). Re fault value = 1001, 1002: - carry out a POWER ON (power off/on) for all components. - upgrade the Motor Module software. - upgrade the Control Unit software. For fault value = 1950: - operate the module in the permissible range. - check the module fan, replace the Motor Module involved. For fault value = 1951: - operate the module in the permissible range. - replace the Motor Module involved. For fault value = 1952: - replace the M",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "NONE (OFF1, OFF2, OFF3)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"s210": {
"t": "SI P2: Defect in a monitoring channel",
"pg": 630,
"c": "The \"Safety Integrated\" function integrated in the drive has identified a fault in monitoring channel 2. As a result of this fault, after the parameterized transition time has elapsed (p9658), fault F01600 is output. Fault value (r0949, interpret decimal): 0: Stop request from another monitoring channel. 1 ... 999: Number of the cross-compared data that resulted in this fault. 2: SI enable safety functions (p9601). Crosswise data comparison is only carried out for the supported bits. 3: SI SGE changeover discrepancy time (p9650). 4: SI transition time from F01611 to STO (p9658). 5: SI enable Safe Brake Control (p9602). 6: SI Motion enable safety functions (p9501). 7: SI delay time of STO for Safe Stop 1 (p9652). 8: SI PROFIsafe address (p9610). 9: SI debounce time for STO/SBC/SS1 (p9651). 14: SI PROFIsafe telegram selection (p9611). 15: SI PROFIsafe bus failure response (p9612). 1000: Watchdog timer has expired. Within the time of approx. 5 x p9650, alternatively, the following was defined: - the signal at F-DI for STO continually changes with time intervals less than or equal to the discrepancy time (p9650). - via PROFIsafe, STO (also as subsequent response) was continually select",
"r": "For fault value = 1 ... 5 and 7 ... 999: - check the data that caused the fault. - upgrade the drive software. - carry out a POWER ON (switch-off/switch-on). For fault value = 1000: - check the wiring of the safety-relevant inputs (SGE) in the first monitoring channel (contact problems). - PROFIsafe: Resolve contact problems/faults at the PROFINET controller. - check the discrepancy time, and if required, increase the value (p9650). For fault value = 1001, 1002: - carry out a POWER ON (switch-off/switch-on). - upgrade the drive software. For fault value = 1950: - operate the module in the permissible range. - test module fan, replace drive. For fault value = 1951: - operate the module in the permissible range. - replace drive. For fault value = 2000, 2001, 2002, 2003: - check the discrepancy time, and if required, increase the value (p9650, p9652). - check the wiring of the F-DI for STO/SBC/SS1 (contact problems). - replace drive. - diagnose the other active faults and resolve the causes. Note: This fault can be acknowledged after removing the cause of the error and after correct selection/deselection of STO. For fault value = 6000 ... 6999: Refer to the description of the message ",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "SI P2: Defect in a monitoring channel",
"pg": 741,
"c": "The drive-integrated \"Safety Integrated\" function on processor 2 has detected a fault in the data cross-check between the two monitoring channels and has initiated a STOP F. As a consequence of this fault, fault F30600 (SI P2: STOP A initiated) is output. Fault value (r0949, interpret decimal): 0: Stop request from the other monitoring channel. 1 ... 999: Number of the cross-compared data that resulted in this fault. This number is also displayed in r9795. 2: SI enable safety functions (p9601, p9801). Crosswise data comparison is only carried out for the supported bits. 3: SI F-DI changeover discrepancy time (p9650, p9850). 8: SI PROFIsafe address (p9610, p9810). 9: SI debounce time for STO (p9651, p9851). 1000: Watchdog timer has expired. Within the time of approx. 5 x p9650, alternatively, the following was defined: - the signal at F-DI continually changed with time intervals less than or equal to the discrepancy time (p9650/p9850). - via PROFIsafe, STO (also as subsequent response) was continually selected and deselected with time intervals less than or equal to the discrepancy time (p9650/p9850). 1001, 1002: Initialization error, change timer / check timer. 2000: Status of the ",
"r": "For fault values 1 ... 999 described in \"Cause\": - Check the cross data comparison that resulted in a STOP F. - Carry out a POWER ON (switch-off/switch-on). For fault value = 1000: - Check the wiring of the F-DI (contact problems). - PROFIsafe: Remove contact problems/faults at the PROFIBUS master/PROFINET controller. - Check the discrepancy time, and if required, increase the value (p9650/p9850). For fault value = 1001, 1002: - Carry out a POWER ON (switch-off/switch-on). For fault value = 2000, 2001, 2002, 2003: - Check the discrepancy time, and if required, increase the value (p9650/p9850). - Check the wiring of the F-DI (contact problems). - Check the causes of the STO selection in r9772. For fault value = 6000 ... 6999: Refer to the description of the message values in safety fault F01611. For fault values that are described in \"Cause\": - Carry out a POWER ON (switch-off/switch-on). - Contact Technical Support. - Replace Control Unit. Note: F-DI: Failsafe Digital Input STO: Safe Torque Off",
"cls": "Safety monitoring channel has identified an error (10)",
"rx": "NONE (OFF1, OFF2, OFF3)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30650",
"cat": "drive",
"type": "fault",
"codes": [
"F30650",
"30650"
],
"title": "안전(SI P2): 승인시험 필요",
"en": "SI P2: Acceptance test required",
"sub": "G120C · S120 · S210",
"meaning": "안전 기능 승인시험(Acceptance test)이 필요합니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "safe",
"slug": "f30650",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 743
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2650
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 635
}
],
"per": {
"s120": {
"t": "SI P2: Acceptance test required",
"pg": 2650,
"c": "The \"Safety Integrated\" function on monitoring channel 2 requires an acceptance test. Note: This fault results in a STOP A that can be acknowledged. Fault value (r0949, interpret decimal): 130: Safety parameters for monitoring channel 2 not available. Note: This fault value is always output when Safety Integrated is commissioned for the first time. 1000: Reference and actual checksum in monitoring channel 2 are not identical (booting). - as a result of the changed current controller sampling time (p0115[0]), the clock cycle time for the Safety Integrated Basic Functions (r9880) was adapted. - Safety parameters set offline and loaded into the Control Unit. - a download was made to the SINAMICS, whose firmware versions in monitoring channel 2 did not correspond to the latest version. The request to switch off the DRIVE-CLiQ component A1007 was present after the download. - at least one checksum-checked piece of data is defective. 2000: Reference and actual checksum in monitoring channel 2 are not identical (commissioning mode). - reference checksum on monitoring channel 2 incorrectly entered (p9899 not equal to r9898). 2003: Acceptance test is required as a safety parameter has been ",
"r": "For fault value = 130: - carry out safety commissioning routine. For fault value = 1000: - check the Safety Integrated Basic Functions (r9880) and adapt the reference checksum (p9899). - again carry out safety commissioning routine. - Using STARTER, activate the safety parameters for the drive involved (change settings, copy parameters, activate settings). - switch off and switch on the drive unit and DRIVE-CLiQ components. If A30650 is still present, repeat the download. - replace the memory card or Control Unit. For fault value = 2000: - check the safety parameters on monitoring channel 2 and adapt the reference checksum (p9899). Re fault value = 2003, 2005: - Carry out an acceptance test and generate an acceptance report. The procedure when carrying out an acceptance test as well as an example of the acceptance report are provided in the following literature: SINAMICS S120 Function Manual Safety Integrated For fault value = 3003: - carry out the function checks for the modified hardware and generate an acceptance report. The procedure when carrying out an acceptance test as well as an example of the acceptance report are provided in the following literature: SINAMICS S120 Functi",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"s210": {
"t": "SI P2: Acceptance test required",
"pg": 635,
"c": "The \"Safety Integrated\" function on monitoring channel 2 requires an acceptance test. Note: This fault results in an STO that can be acknowledged. Fault value (r0949, interpret decimal): 130: Safety parameters for monitoring channel 2 not available. Note: This fault value is always output when Safety Integrated is commissioned for the first time. 1000: Reference and actual checksum in monitoring channel 2 are not identical (booting). - safety parameters set offline and loaded to the drive. - at least one checksum-checked piece of data is defective. 2000: Reference and actual checksum in monitoring channel 2 are not identical (commissioning mode). 2003: Acceptance test is required as a safety parameter has been changed. 3003: Acceptance test is required as a hardware-related safety parameter has been changed. 9999: Subsequent response of another safety-related fault that occurred when booting that requires an acceptance test.",
"r": "For fault value = 130: - carry out safety commissioning routine. For fault value = 1000: - again carry out safety commissioning routine. - replace the memory card or drive. For fault value = 2000: - confirm the data change using the commissioning tool. For fault value = 2003: - carry out an acceptance test and generate an acceptance report. For fault value = 3003: - carry out the function checks for the modified hardware and generate an acceptance report. For fault value = 9999: - carry out diagnostics for the other safety-related fault that is present. Note: SI: Safety Integrated STO: Safe Torque Off",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "SI P2: Acceptance test required",
"pg": 743,
"c": "The drive-integrated \"Safety Integrated\" function on processor 2 requires an acceptance test. Note: This fault results in a STOP A that can be acknowledged. Fault value (r0949, interpret decimal): 130: Safety parameters for processor 2 not available. Note: This fault value is always output when Safety Integrated is commissioned for the first time. 1000: Reference and actual checksum on processor 2 are not identical (booting). - at least one checksum-checked piece of data is defective. - safety parameters set offline and loaded into the Control Unit. 2000: Reference and actual checksum on processor 2 are not identical (commissioning mode). - reference checksum incorrectly entered on processor 2 (p9899 not equal to r9898). 2003: Acceptance test is required as a safety parameter has been changed. 2010: Enable of safety-related brake control between the two monitoring channels differ (p9602 not equal to p9802). 9999: Subsequent response of another safety-related fault that occurred when booting that requires an acceptance test.",
"r": "For fault value = 130: - Carry out safety commissioning routine. For fault value = 1000: - Again carry out safety commissioning routine. - Replace the memory card or Control Unit. - Using STARTER, activate the safety parameters for the drive involved (change settings, copy parameters, activate settings). For fault value = 2000: - check the safety parameters on processor 2 and adapt the reference checksum (p9899). For fault value = 2003: - Carry out an acceptance test and generate an acceptance report. For fault value = 2010: - check the enable the safety-related brake control on both monitoring channels (p9602 = p9802). For fault value = 9999: - carry out diagnostics for the other safety-related fault that is present. See also: p9799 (SI reference checksum SI parameters (processor 1)), p9899 (SI reference checksum SI parameters (processor 2))",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "OFF2",
"ack": "IMMEDIATELY (POWER ON)",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30802",
"cat": "drive",
"type": "fault",
"codes": [
"F30802",
"30802"
],
"title": "전력부: 타임슬라이스 오버플로",
"en": "Power unit: Time slice overflow",
"sub": "G120C · S120",
"meaning": "파워유닛 내부 시간 할당을 초과했습니다. 펌웨어·기술지원 확인 대상입니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30802",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 746
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2677
}
],
"per": {
"s120": {
"t": "Power unit: Time slice overflow",
"pg": 2677,
"c": "A time slice overflow has occurred. Fault value (r0949, interpret decimal): xx: Time slice number xx",
"r": "- carry out a POWER ON (power off/on) for all components. - upgrade firmware to later version. - contact the Hotline.",
"cls": "Hardware / software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Time slice overflow",
"pg": 746,
"c": "A time slice overflow has occurred. Fault value (r0949, interpret decimal): xx: Time slice number xx",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - Upgrade firmware to later version. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30804",
"cat": "drive",
"type": "fault",
"codes": [
"F30804",
"30804"
],
"title": "전력부: CRC 오류",
"en": "Power unit: CRC",
"sub": "G120C · S120",
"meaning": "파워유닛 내부 데이터 CRC 검사에서 오류가 났습니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2 (OFF1, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30804",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 747
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2677
}
],
"per": {
"s120": {
"t": "Power unit: CRC",
"pg": 2677,
"c": "A CRC error has occurred for the power unit.",
"r": "- carry out a POWER ON (power off/on) for all components. - upgrade firmware to later version. - contact the Hotline.",
"cls": "Hardware / software error (1)",
"rx": "Infeed: OFF2 (OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: CRC",
"pg": 747,
"c": "A checksum error (CRC error) has occurred for the power unit.",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - Upgrade firmware to later version. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2 (OFF1, OFF3)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30805",
"cat": "drive",
"type": "fault",
"codes": [
"F30805",
"30805"
],
"title": "전력부: EEPROM 체크섬 오류",
"en": "Power unit: EEPROM checksum error",
"sub": "G120C · S120 · S210",
"meaning": "파워유닛 EEPROM 체크섬이 맞지 않습니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30805",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 747
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2678
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 645
}
],
"per": {
"s120": {
"t": "Power unit: EEPROM checksum error",
"pg": 2678,
"c": "Internal parameter data is corrupted. Fault value (r0949, interpret hexadecimal): 01: EEPROM access error. 02: Too many blocks in the EEPROM.",
"r": "Replace the module.",
"cls": "Hardware / software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Power unit: EEPROM checksum error",
"pg": 645,
"c": "Internal parameter data is corrupted. Fault value (r0949, interpret decimal): 01: EEPROM access error. 02: Too many blocks in the EEPROM. 03: Safety EEPROM data error. ... 20: Safety EEPROM data error.",
"r": "Replace the power unit involved.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s210"
},
"g120c": {
"t": "Power unit: EEPROM checksum error",
"pg": 747,
"c": "Internal parameter data is corrupted. Fault value (r0949, interpret hexadecimal): 01: EEPROM access error. 02: Too many blocks in the EEPROM.",
"r": "Replace the module.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30809",
"cat": "drive",
"type": "fault",
"codes": [
"F30809",
"30809"
],
"title": "전력부: 스위칭 정보 무효",
"en": "Power unit: Switching information not valid",
"sub": "G120C · S120",
"meaning": "파워유닛 스위칭 상태 정보가 유효하지 않습니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30809",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 747
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2678
}
],
"per": {
"s120": {
"t": "Power unit: Switching information not valid",
"pg": 2678,
"c": "For 3P gating unit, the following applies: The last switching status word in the setpoint telegram is identified by the end ID. Such an end ID was not found.",
"r": "- carry out a POWER ON (power off/on) for all components. - upgrade firmware to later version. - contact the Hotline.",
"cls": "Hardware / software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: Switching information not valid",
"pg": 747,
"c": "For 3P gating unit, the following applies: The last switching status word in the setpoint telegram is identified by the end ID. Such an end ID was not found.",
"r": "- Carry out a POWER ON (switch-off/switch-on) for all components. - Upgrade firmware to later version. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30850",
"cat": "drive",
"type": "fault",
"codes": [
"F30850",
"30850"
],
"title": "전력부: 내부 소프트웨어 오류",
"en": "Power unit: Internal software error",
"sub": "G120C · S120",
"meaning": "파워유닛 내부 소프트웨어 오류입니다. 전원 재투입 후 반복되면 지원을 요청합니다.",
"cls": "Hardware/software error (1)",
"react": "OFF1 (NONE, OFF2, OFF3)",
"ack": "POWER ON",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30850",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 747
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2682
}
],
"per": {
"s120": {
"t": "Power unit: Internal software error",
"pg": 2682,
"c": "An internal software error has occurred in the power unit. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- replace power unit. - if required, upgrade the firmware in the power unit. - contact the Hotline.",
"cls": "Hardware / software error (1)",
"rx": "Infeed: OFF1 (NONE, OFF2)",
"ack": "POWER ON",
"d": "s120"
},
"g120c": {
"t": "Power unit: Internal software error",
"pg": 747,
"c": "An internal software error has occurred in the power unit. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting.",
"r": "- replace power unit. - if required, upgrade the firmware in the power unit. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30903",
"cat": "drive",
"type": "fault",
"codes": [
"F30903",
"30903"
],
"title": "전력부: I2C 버스 오류",
"en": "Power unit: I2C bus error occurred",
"sub": "G120C · S120",
"meaning": "파워유닛 내부 I2C 버스 통신 오류입니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"g120c",
"s120"
],
"fam": "power",
"slug": "f30903",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 748
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2687
}
],
"per": {
"s120": {
"t": "Power unit: I2C bus error occurred",
"pg": 2687,
"c": "Communications error with an EEPROM or A/D converter. Fault value (r0949, interpret hexadecimal): 80000000 hex: - internal software error. 00000001 hex ... 0000FFFF hex: - module fault.",
"r": "Re fault value = 80000000 hex: - upgrade firmware to later version. Re fault value = 00000001 hex ... 0000FFFF hex: - replace the module.",
"cls": "Hardware / software error (1)",
"rx": "Infeed: NONE (OFF1, OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"g120c": {
"t": "Power unit: I2C bus error occurred",
"pg": 748,
"c": "Communications error with an EEPROM or an analog/digital converter. Fault value (r0949, interpret hexadecimal): 80000000 hex: - internal software error. 00000001 hex ... 0000FFFF hex: - module fault.",
"r": "For fault value = 80000000 hex: - Upgrade firmware to later version. For fault value = 00000001 hex ... 0000FFFF hex: - replace the module.",
"cls": "Hardware/software error (1)",
"rx": "OFF2 (IASC/DCBRK, NONE, OFF1, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f30950",
"cat": "drive",
"type": "fault",
"codes": [
"F30950",
"30950"
],
"title": "전력부: 내부 소프트웨어 오류",
"en": "Power unit: Internal software error",
"sub": "G120C · S120 · S210",
"meaning": "파워유닛 내부 소프트웨어 오류입니다.",
"cls": "Hardware/software error (1)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"g120c",
"s120",
"s210"
],
"fam": "power",
"slug": "f30950",
"src": [
{
"t": "SINAMICS G120C List Manual (02/2023, A5E33840768)",
"u": "https://cache.industry.siemens.com/dl/files/922/109817922/att_1133717/v1/G120C_list_man_0223_en-US.pdf",
"pg": 748
},
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2688
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 646
}
],
"per": {
"s120": {
"t": "Power unit: Internal software error",
"pg": 2688,
"c": "An internal software error has occurred. Fault value (r0949, interpret decimal): Information about the fault source. Only for internal Siemens troubleshooting.",
"r": "- If necessary, upgrade the firmware in the power unit to a later version. - contact the Hotline.",
"cls": "Hardware / software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s120"
},
"s210": {
"t": "Power unit: Internal software error",
"pg": 646,
"c": "An internal software error has occurred. Fault value (r0949, interpret decimal): Information about the fault source. Only for internal Siemens troubleshooting.",
"r": "- if necessary, upgrade the firmware in the power unit to a later version. - contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "s210"
},
"g120c": {
"t": "Power unit: Internal software error",
"pg": 748,
"c": "An internal software error has occurred. Fault value (r0949, interpret decimal): Information about the fault source. Only for internal Siemens troubleshooting.",
"r": "- if necessary, upgrade the firmware in the power unit to a later version. - Contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "g120c"
}
},
"kw": []
},
{
"id": "drive-f31100",
"cat": "drive",
"type": "fault",
"codes": [
"F31100",
"31100"
],
"title": "엔코더 1: 영점(Z상) 간격 오차",
"en": "Encoder 1: Zero mark distance error",
"sub": "S120 · V90",
"meaning": "측정한 제로마크 간격이 파라미터에 설정한 간격과 다릅니다. r0949에 마지막 측정 간격이 증분 단위로 남습니다(4증분 = 1펄스).",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE (OFF1, OFF2)",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31100",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2689
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 325
}
],
"per": {
"s120": {
"t": "Encoder 1: Zero mark distance error",
"pg": 2689,
"c": "The measured zero mark distance does not correspond to the parameterized zero mark distance. For distance-coded encoders, the zero mark distance is determined from zero marks detected pairs. This means that if a zero mark is missing, depending on the pair generation, this cannot result in a fault and also has no effect in the system. The zero mark distance for the zero mark monitoring is set in p0425 (rotary encoder) or p0424 (linear encoder). Fault value (r0949, interpret decimal): Last measured zero mark distance in increments (4 increments = 1 encoder pulse). The sign designates the direction of motion when detecting the zero mark distance. See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- check that the encoder cables are routed in compliance with EMC. - check the plug connections. - check the encoder type (encoder with equidistant zero marks). - adapt the parameter for the distance between zero marks (p0424, p0425). - if message output above speed threshold, reduce filter time if necessary (p0438). - replace the encoder or encoder cable.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE (OFF1, OFF2)",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"v90": {
"t": "Zero mark distance error",
"pg": 325,
"c": "The measured zero mark distance does not correspond to the parameterized zero mark distance. For distance-coded encoders, the zero mark distance is determined from zero marks detected pairs. This means that if a zero mark is missing, depending on the pair generation, this cannot result in a fault and also has no effect in the system. Cause",
"r": "• Check that the encoder cables are routed in compliance with EMC. • Check the plug connections • Replace the encoder or encoder cable 323 Remedy",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": [],
"causes": [
"엔코더 케이블 EMC 불량",
"커넥터 접촉 불량",
"제로마크가 등간격이 아닌 엔코더 사용",
"p0424(리니어)/p0425(로터리) 설정 불일치"
],
"steps": [
"엔코더 케이블을 EMC 규정대로 배선했는지 확인합니다.",
"플러그 연결부를 점검합니다.",
"엔코더 형식과 제로마크 간격을 확인하고 p0424/p0425를 맞춥니다.",
"고속에서만 나면 p0438 필터 시간을 줄입니다.",
"반복되면 엔코더 또는 케이블을 교체합니다."
],
"tia": "Startdrive → Encoder 진단, r0949. 펄스 수 p0408도 함께 확인.",
"params": [
"p0424",
"p0425",
"p0438",
"r0949"
],
"detail": 1
},
{
"id": "drive-f31101",
"cat": "drive",
"type": "fault",
"codes": [
"F31101",
"31101"
],
"title": "엔코더 1: 영점(Z상) 신호 없음",
"en": "Encoder 1: Zero mark failed",
"sub": "S120 · V90",
"meaning": "영점 신호가 들어오지 않습니다. 엔코더 커넥터와 배선을 확인합니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE (OFF1, OFF2)",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31101",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2690
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 326
}
],
"per": {
"s120": {
"t": "Encoder 1: Zero mark failed",
"pg": 2690,
"c": "The 1.5 x parameterized zero mark distance was exceeded. The zero mark distance for the zero mark monitoring is set in p0425 (rotary encoder) or p0424 (linear encoder). Fault value (r0949, interpret decimal): Number of increments after POWER ON or since the last zero mark that was detected (4 increments = 1 encoder pulse). See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- check that the encoder cables are routed in compliance with EMC. - check the plug connections. - check the encoder type (encoder with equidistant zero marks). - adapt the parameter for the clearance between zero marks (p0425). - if message output above speed threshold, reduce filter time if necessary (p0438). - when p0437.1 is active, check p4686. - replace the encoder or encoder cable.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE (OFF1, OFF2)",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"v90": {
"t": "Zero mark failed",
"pg": 326,
"c": "The 1.5 x parameterized zero mark dis- tance was exceeded.",
"r": "• Check that the encoder cables are routed in compliance with EMC. • Check the plug connections. • Replace the encoder or encoder cable.",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f31110",
"cat": "drive",
"type": "fault",
"codes": [
"F31110",
"31110"
],
"title": "엔코더 1: 시리얼 통신 오류",
"en": "Encoder 1: Serial communications error",
"sub": "S120 · V90",
"meaning": "엔코더와 평가 모듈 사이의 직렬 통신 프로토콜 전송에 오류가 생겼습니다. r0949으로 CRC 오류·무응답 등 원인을 구분합니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31110",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2691
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 326
}
],
"per": {
"s120": {
"t": "Encoder 1: Serial communications error",
"pg": 2691,
"c": "Serial communication protocol transfer error between the encoder and evaluation module. Fault value (r0949, interpret binary): Bit 0: Alarm bit in the position protocol. Bit 1: Incorrect quiescent level on the data line. Bit 2: Encoder does not respond (does not supply a start bit within 50 ms). Bit 3: CRC error: The checksum in the protocol from the encoder does not match the data. Bit 4: Encoder acknowledgement error: The encoder incorrectly understood the task (request) or cannot execute it. Bit 5: Internal error in the serial driver: An illegal mode command was requested. Bit 6: Timeout when cyclically reading. Bit 7: Timeout for the register communication. Bit 8: Protocol is too long (e.g. > 64 bits). Bit 9: Receive buffer overflow. Bit 10: Frame error when reading twice. Bit 11: Parity error. Bit 12: Data line signal level error during the monoflop time. Bit 13: Data line incorrect. Bit 14: Fault for the register communication. Bit 15: Internal communication error. Note: For an EnDat 2.2 encoder, the significance of the fault value for F3x135 (x = 1, 2, 3) is described.",
"r": "Re fault value, bit 0 = 1: - Enc defect F31111 may provide additional details. Re fault value, bit 1 = 1: - Incorrect encoder type / replace the encoder or encoder cable. Re fault value, bit 2 = 1: - Incorrect encoder type / replace the encoder or encoder cable. Re fault value, bit 3 = 1: - EMC / connect the cable shield, replace the encoder or encoder cable. Re fault value, bit 4 = 1: - EMC / connect the cable shield, replace the encoder or encoder cable, replace the Sensor Module. Re fault value, bit 5 = 1: - EMC / connect the cable shield, replace the encoder or encoder cable, replace the Sensor Module. Re fault value, bit 6 = 1: - Update Sensor Module firmware. Re fault value, bit 7 = 1: - Incorrect encoder type / replace the encoder or encoder cable. Re fault value, bit 8 = 1: - Check parameterization (p0429.2). Re fault value, bit 9 = 1: - EMC / connect the cable shield, replace the encoder or encoder cable, replace the Sensor Module. Re fault value, bit 10 = 1: - Check parameterization (p0429.2, p0449). Re fault value, bit 11 = 1: - Check parameterization (p0436). Re fault value, bit 12 = 1: - Check parameterization (p0429.6). Re fault value, bit 13 = 1: - Check data line. R",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"v90": {
"t": "Serial communications error",
"pg": 326,
"c": "Serial communication protocol transfer error between the encoder and evaluation module.",
"r": "• Check the encoder cable and shielding connection. • Replace the encoder cable/encoder.",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": [],
"causes": [
"엔코더 케이블 EMC·차폐 불량",
"커넥터 접촉 불량",
"엔코더 또는 Sensor Module 결함",
"엔코더 형식·파라미터 불일치"
],
"steps": [
"엔코더 케이블 차폐와 접지를 확인합니다.",
"커넥터를 재체결하고 핀 손상을 확인합니다.",
"r0949 비트로 원인을 구분합니다.",
"엔코더·케이블·Sensor Module을 순서대로 교체 시험합니다.",
"Sensor Module 펌웨어와 엔코더 형식을 확인합니다."
],
"tia": "Startdrive → r0949(2진 표시), Sensor Module 진단.",
"params": [
"r0949",
"p0404",
"p0491"
],
"detail": 1
},
{
"id": "drive-f31111",
"cat": "drive",
"type": "fault",
"codes": [
"F31111",
"31111"
],
"title": "엔코더 1: 절대값 엔코더 내부 오류",
"en": "Encoder 1: Absolute encoder internal error",
"sub": "S120 · V90",
"meaning": "절대값 엔코더 내부에서 오류가 보고됐습니다(배터리·내부 기억).",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31111",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2692
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 326
}
],
"per": {
"s120": {
"t": "Encoder 1: Absolute encoder internal error",
"pg": 2692,
"c": "The absolute encoder fault word supplies fault bits that have been set. Fault value (r0949, interpret binary): yyyyxxxx hex: yyyy = supplementary information, xxxx = fault cause yyyy = 0: Bit 0: Lighting system failed. Bit 1: Signal amplitude too low. Bit 2: Position value incorrect. Bit 3: Encoder power supply overvoltage condition. Bit 4: Encoder power supply undervoltage condition. Bit 5: Encoder power supply overcurrent condition. Bit 6: The battery must be changed. yyyy = 1: Bit 0: Signal amplitude outside the control range. Bit 1: Error multiturn interface Bit 2: Internal data error (singleturn/multiturn not with single steps). Bit 3: Error EEPROM interface. Bit 4: SAR converter error. Bit 5: Fault for the register data transfer. Bit 6: Internal error identified at the error pin (nErr). Bit 7: Temperature threshold exceeded or fallen below. See also: p0491 (Motor encoder fault response ENCODER)",
"r": "For yyyy = 0: Re fault value, bit 0 = 1: Encoder is defective. Replace the encoder, where the motor encoder has a direct DRIVE-CLiQ socket: Replace the motor. Re fault value, bit 1 = 1: Encoder is defective. Replace the encoder, where the motor encoder has a direct DRIVE-CLiQ socket: Replace the motor. Re fault value, bit 2 = 1: Encoder is defective. Replace the encoder, where the motor encoder has a direct DRIVE-CLiQ socket: Replace the motor. Re fault value, bit 3 = 1: 5 V power supply voltage fault. When using an SMC: Check the plug-in cable between the encoder and SMC or replace the SMC. When a motor encoder with a direct DRIVE-CLiQ connection is used: Replace the motor. Re fault value, bit 4 = 1: 5 V power supply voltage fault. When using an SMC: Check the plug-in cable between the encoder and SMC or replace the SMC. When using a motor with DRIVE-CLiQ: Replace the motor. Re fault value, bit 5 = 1: Encoder is defective. Replace the encoder, where the motor encoder has a direct DRIVE-CLiQ socket: Replace the motor. Re fault value, bit 6 = 1: The battery must be changed (only for encoders with battery back-up). For yyyy = 1: Encoder is defective. Replace encoder.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"v90": {
"t": "Encoder 1: Absolute encoder internal error",
"pg": 326,
"c": "The absolute encoder fault word supplies fault bits that have been set.",
"r": "• Check the encoder cable connection and make sure the cables are routed in com- pliance with EMC. • Check the motor temperature. • Replace the motor/encoder.",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f31112",
"cat": "drive",
"type": "fault",
"codes": [
"F31112",
"31112"
],
"title": "엔코더 1: 시리얼 프로토콜 오류 비트",
"en": "Encoder 1: Error bit set in the serial protocol",
"sub": "S120 · V90",
"meaning": "엔코더가 프로토콜 오류 비트를 보냈습니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31112",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2693
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 326
}
],
"per": {
"s120": {
"t": "Encoder 1: Error bit set in the serial protocol",
"pg": 2693,
"c": "The encoder sends a set error bit via the serial protocol. Fault value (r0949, interpret binary): Bit 0: Fault bit in the position protocol.",
"r": "For fault value, bit 0 = 1: In the case of an EnDat encoder, F31111 may provide further details.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"v90": {
"t": "Error bit set in the serial protocol",
"pg": 326,
"c": "The encoder sends a set error bit via the serial protocol.",
"r": "Refer to F31111.",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f31115",
"cat": "drive",
"type": "fault",
"codes": [
"F31115",
"31115"
],
"title": "엔코더 1: A/B 트랙 진폭 오류",
"en": "Encoder 1: Amplitude error track A or B (A^2 + B^2)",
"sub": "S120",
"meaning": "A·B 트랙 합성 신호 레벨이 허용 하한 아래로 내려갔습니다. r0949은 yyyyxxxx 16진수로 A트랙·B트랙 레벨을 담습니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31115",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2694
}
],
"per": {
"s120": {
"t": "Encoder 1: Amplitude error track A or B (A^2 + B^2)",
"pg": 2694,
"c": "The amplitude (root of A^2 + B^2) for encoder 1 exceeds the permissible tolerance. Fault value (r0949, interpret hexadecimal): yyyyxxxx hex: yyyy = Signal level, track B (16 bits with sign). xxxx = Signal level, track A (16 bits with sign). The nominal signal level of the encoder must lie in the range 375 mV to 600 mV (500 mV -25/+20 %). The response thresholds are < 170 mV (observe the frequency response of the encoder) and > 750 mV. A signal level of 500 mV peak value corresponds to the numerical value 5333 hex = 21299 dec. Note for Sensor Modules for resolvers (e.g. SMC10): The nominal signal level is at 2900 mV (2.0 Vrms). The response thresholds are < 1070 mV and > 3582 mV. A signal level of 2900 mV peak value corresponds to the numerical value 6666 hex = 26214 dec. Note: The analog values of the amplitude error are not measured at the same time with the hardware fault output by the Sensor Module. See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- check that the encoder cables and shielding are routed in compliance with EMC. - check the plug connections. - replace the encoder or encoder cable. - check the Sensor Module (e.g. contacts). The following applies to measuring systems without their own bearing system: - adjust the scanning head and check the bearing system of the measuring wheel. The following applies for measuring systems with their own bearing system: - ensure that the encoder housing is not subject to any axial force.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
}
},
"kw": [],
"causes": [
"엔코더 케이블·차폐 불량",
"커넥터 접촉 불량",
"엔코더 또는 케이블 손상",
"Sensor Module 접점 불량",
"측정 헤드 간격·베어링 이상"
],
"steps": [
"r0949을 16진수로 읽어 A/B 트랙 레벨을 확인합니다(500mV ≈ 5333 hex).",
"케이블 차폐·접지와 커넥터를 확인합니다.",
"Sensor Module 접점을 점검합니다.",
"자체 베어링이 없는 측정기는 스캔 헤드를 조정하고, 있는 측은 축방향 힘이 걸리지 않게 합니다.",
"엔코더·케이블을 교체합니다."
],
"tia": "Startdrive → r0949, 엔코더 진단.",
"params": [
"r0949",
"p0491"
],
"detail": 1
},
{
"id": "drive-f31116",
"cat": "drive",
"type": "fault",
"codes": [
"F31116",
"31116"
],
"title": "엔코더 1: A+B 진폭 감시 오류",
"en": "Encoder 1: Amplitude error monitoring track A + B",
"sub": "S120",
"meaning": "A·B 신호 진폭 감시에서 오류가 났습니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "IMMEDIATELY",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31116",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2695
}
],
"per": {
"s120": {
"t": "Encoder 1: Amplitude error monitoring track A + B",
"pg": 2695,
"c": "The amplitude of the rectified encoder signals A and B and the amplitude from the roots of A^2 + B^2 for encoder 1 are not within the tolerance bandwidth. Fault value (r0949, interpret hexadecimal): yyyyxxxx hex: yyyy = Signal level, track B (16 bits with sign). xxxx = Signal level, track A (16 bits with sign). The nominal signal level of the encoder must lie in the range 375 mV to 600 mV (500 mV -25/+20 %). The response thresholds are < 130 mV (observe the frequency response of the encoder) and > 955 mV. A signal level of 500 mV peak value corresponds to the numerical value 5333 hex = 21299 dec. Note: The analog values of the amplitude error are not measured at the same time with the hardware fault output by the Sensor Module. See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- check that the encoder cables and shielding are routed in compliance with EMC. - check the plug connections. - replace the encoder or encoder cable. - check the Sensor Module (e.g. contacts).",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f31117",
"cat": "drive",
"type": "fault",
"codes": [
"F31117",
"31117"
],
"title": "엔코더 1: A/B/R 신호 반전 오류",
"en": "Encoder 1: Inversion error signals A/B/R",
"sub": "S120 · V90",
"meaning": "A·B·R 신호의 상(극성)이 뒤바뀌었습니다. 배선 결선을 확인합니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "IMMEDIATELY",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31117",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2695
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 326
}
],
"per": {
"s120": {
"t": "Encoder 1: Inversion error signals A/B/R",
"pg": 2695,
"c": "For a square-wave encoder (bipolar, double ended) signals A*, B* and R* are not inverted with respect to signals A, B and R. Fault value (r0949, interpret binary): Bits 0 ... 15: Only for internal Siemens troubleshooting. Bit 16: Error track A. Bit 17: Error track B. Bit 18: Error track R. Note: For SMC30 (order no.. 6SL3055-0AA00-5CA0 and 6SL3055-0AA00-5CA1 only), CUA32, and CU310, the following applies: A square-wave encoder without track R is used and track monitoring (p0405.2 = 1) is activated. See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- Check the encoder/cable. - Does the encoder supply signals and the associated inverted signals? Note: For SMC30 (order no. 6SL3055-0AA00-5CA0 and 6SL3055-0AA00-5CA1 only), the following applies: - check the setting of p0405 (p0405.2 = 1 is only possible if the encoder is connected at X520). For a square-wave encoder without track R, the following jumpers must be set for the connection at X520 (SMC30) or X23 (CUA32, CU310): - pin 10 (reference signal R) <--> pin 7 (encoder power supply, ground) - pin 11 (reference signal R inverted) <--> pin 4 (encoder power supply)",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "IMMEDIATELY",
"d": "s120"
},
"v90": {
"t": "Inversion error signals A/B/R",
"pg": 326,
"c": "• For a square-wave encoder (bipolar, double ended) signals A*, B* and R* are not inverted with respect to signals A, B and R. • The encoder sends signals and the associated inverted signals at the same time.",
"r": "• Check the encoder and cable and the connection of them.",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f31118",
"cat": "drive",
"type": "fault",
"codes": [
"F31118",
"31118"
],
"title": "엔코더 1: 속도 차이 허용범위 초과",
"en": "Encoder 1: Speed difference outside the tolerance range",
"sub": "S120",
"meaning": "엔코더 속도와 모델 속도 차이가 큽니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31118",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2696
}
],
"per": {
"s120": {
"t": "Encoder 1: Speed difference outside the tolerance range",
"pg": 2696,
"c": "For an HTL/TTL encoder, the speed difference has exceeded the value in p0492 over several sampling cycles. The change to the averaged speed actual value - if applicable - is monitored in the current controller sampling time. Encoder 1 is used as motor encoder and can be effective has fault response to change over to encoderless operation. Fault value (r0949, interpret decimal): Only for internal Siemens troubleshooting. See also: p0491, p0492",
"r": "- check the tachometer feeder cable for interruptions. - check the grounding of the tachometer shielding. - if required, increase the maximum speed difference per sampling cycle (p0492).",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f31120",
"cat": "drive",
"type": "fault",
"codes": [
"F31120",
"31120"
],
"title": "엔코더 1: 엔코더 전원 공급 오류",
"en": "Encoder 1: Power supply voltage fault",
"sub": "S120 · S210",
"meaning": "엔코더 전원 감시가 동작했습니다. r0949을 2진수로 읽으면 원인이 비트로 나옵니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"s210"
],
"fam": "encoder",
"slug": "f31120",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2696
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 646
}
],
"per": {
"s120": {
"t": "Encoder 1: Power supply voltage fault",
"pg": 2696,
"c": "A power supply fault was detected for encoder 1. Fault value (r0949, interpret binary): Bit 0: Undervoltage condition on the sense line. Bit 1: Overcurrent condition for the encoder power supply. Bit 2: Overcurrent condition for encoder power supply on cable resolver excitation negative. Bit 3: Overcurrent condition for encoder power supply on cable resolver excitation positive. Bit 4: The 24 V power supply through the Power Module (PM) is overloaded. Bit 5: Overcurrent at the EnDat connection of the converter. Bit 6: Overvoltage at the EnDat connection of the converter. Bit 7: Hardware fault at the EnDat connection of the converter. Note: If the encoder cables 6FX2002-2EQ00-.... and 6FX2002-2CH00-.... are interchanged, this can result in the encoder being destroyed because the pins of the operating voltage are reversed. See also: p0491 (Motor encoder fault response ENCODER)",
"r": "Re fault value, bit 0 = 1: - correct encoder cable connected? - check the plug connections of the encoder cable. - SMC30: Check the parameterization (p0404.22). Re fault value, bit 1 = 1: - correct encoder cable connected? - replace the encoder or encoder cable. Re fault value, bit 2 = 1: - correct encoder cable connected? - replace the encoder or encoder cable. Re fault value, bit 3 = 1: - correct encoder cable connected? - replace the encoder or encoder cable. Re fault value, bit 5 = 1: - Measuring unit correctly connected at the converter? - Replace the measuring unit or the cable to the measuring unit. Re fault value, bit 6, 7 = 1: - Replace the defective EnDat 2.2 converter.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"s210": {
"t": "Encoder 1: Encoder power supply fault",
"pg": 646,
"c": "An encoder power supply fault was detected. Fault value (r0949, interpret binary): Bit 0: Undervoltage condition on the sense line. Bit 1: Overcurrent condition for the encoder power supply. Bit 2: Overcurrent condition for encoder power supply on cable resolver excitation negative. Bit 3: Overcurrent condition for encoder power supply on cable resolver excitation positive. Bit 4: The 24 V power supply through the Power Module (PM) is overloaded. Bit 5: Overcurrent at the EnDat connection of the converter. Bit 6: Overvoltage at the EnDat connection of the converter. Bit 7: Hardware fault at the EnDat connection of the converter. Note: If the encoder cables 6FX2002-2EQ00-.... and 6FX2002-2CH00-.... are interchanged, this can result in the encoder being destroyed because the pins of the operating voltage are reversed.",
"r": "For fault value, bit 0 = 1: - correct encoder cable connected? - check the plug connections of the encoder cable. - SMC30: Check the parameterization (p0404.22). For fault value, bit 1 = 1: - correct encoder cable connected? - replace the encoder or encoder cable. For fault value, bit 2 = 1: - correct encoder cable connected? - replace the encoder or encoder cable. For fault value, bit 3 = 1: - correct encoder cable connected? - replace the encoder or encoder cable. For fault value, bit 5 = 1: - Measuring unit correctly connected at the converter? - Replace the measuring unit or the cable to the measuring unit. For fault value, bit 6, 7 = 1: - Replace the defective EnDat 2.2 converter.",
"cls": "Actual position/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "s210"
}
},
"kw": [],
"causes": [
"bit0 감지선 저전압 — 케이블·커넥터 확인",
"bit1~3 엔코더 전원 과전류 — 케이블/엔코더 교체",
"bit4 PM을 통한 24V 과부하",
"bit5 EnDat 과전류, bit6/7 EnDat 과전압·HW 결함"
],
"steps": [
"r0949을 2진수로 읽어 어떤 비트가 켜졌는지 확인합니다.",
"엔코더 케이블 품번이 맞는지 확인합니다. 6FX2002-2EQ00과 2CH00을 바꿔 끼우면 전원 핀이 반전되어 엔코더가 파손될 수 있습니다.",
"SMC30이면 bit0에서 p0404.22를 확인합니다.",
"과전류 비트면 엔코더·케이블을 교체합니다."
],
"tia": "Startdrive → r0949(2진 표시), p0404.22.",
"params": [
"r0949",
"p0404"
],
"detail": 1
},
{
"id": "drive-f31125",
"cat": "drive",
"type": "fault",
"codes": [
"F31125",
"31125"
],
"title": "엔코더 1: A/B 트랙 진폭 과대",
"en": "Encoder 1: Amplitude error track A or B overcontrolled",
"sub": "S120",
"meaning": "A·B 트랙 합성 신호 레벨이 허용 상한(약 750mV)을 넘었습니다. r0949은 yyyyxxxx로 A/B 트랙 레벨을 담습니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31125",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2699
}
],
"per": {
"s120": {
"t": "Encoder 1: Amplitude error track A or B overcontrolled",
"pg": 2699,
"c": "The amplitude of track A or B for encoder 1 exceeds the permissible tolerance band. Fault value (r0949, interpret hexadecimal): yyyyxxxx hex: yyyy = Signal level, track B (16 bits with sign). xxxx = Signal level, track A (16 bits with sign). The nominal signal level of the encoder must lie in the range 375 mV to 600 mV (500 mV -25/+20 %). The response threshold is > 750 mV. This fault also occurs if the A/D converter is overcontrolled. A signal level of 500 mV peak value corresponds to the numerical value 5333 hex = 21299 dec. Note for Sensor Modules for resolvers (e.g. SMC10): The nominal signal level is at 2900 mV (2.0 Vrms). The response threshold is > 3582 mV. A signal level of 2900 mV peak value corresponds to the numerical value 6666 hex = 26214 dec. Note: The analog values of the amplitude error are not measured at the same time with the hardware fault output by the Sensor Module. See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- check that the encoder cables and shielding are routed in compliance with EMC. - replace the encoder or encoder cable.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
}
},
"kw": [],
"causes": [
"엔코더 신호 레벨 과대",
"케이블·차폐 불량",
"엔코더 또는 케이블 손상",
"아날로그/디지털 변환기 과입력"
],
"steps": [
"r0949을 16진수로 읽어 트랙 레벨을 확인합니다.",
"케이블 차폐·접지를 확인합니다.",
"엔코더 또는 케이블을 교체합니다."
],
"tia": "Startdrive → r0949, 엔코더 진단.",
"params": [
"r0949",
"p0491"
],
"detail": 1
},
{
"id": "drive-f31130",
"cat": "drive",
"type": "fault",
"codes": [
"F31130",
"31130"
],
"title": "엔코더 1: 조동기 영점·위치 오차",
"en": "Encoder 1: Zero mark and position error from the coarse synchronization",
"sub": "S120 · V90",
"meaning": "조동기(coarse sync) 후 영점과 위치가 맞지 않습니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31130",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2701
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 326
}
],
"per": {
"s120": {
"t": "Encoder 1: Zero mark and position error from the coarse synchronization",
"pg": 2701,
"c": "After initializing the pole position using track C/D, Hall signals or pole position identification routine, the zero mark was detected outside the permissible range. For distance-coded encoders, the test is carried out after passing 2 zero marks. Fine synchronization was not carried out. When initializing via track C/D (p0404) then it is checked whether the zero mark occurs in an angular range of +/-18 ° mechanical. When initializing via Hall sensors (p0404) or pole position identification (p1982) it is checked whether the zero mark occurs in an angular range of +/-60 ° electrical. Fault value (r0949, interpret hexadecimal): yyyyxxxx hex yyyy: Determined mechanical zero mark position (can only be used for track C/D). xxxx: Deviation of the zero mark from the expected position as electrical angle. Scaling: 32768 dec = 180 ° See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- Check p0431 and, if necessary, correct (trigger via p1990 = 1 if necessary). - check that the encoder cables are routed in compliance with EMC. - check the plug connections. - if the Hall sensor is used as an equivalent for track C/D, check the connection. - Check the connection of track C or D. - replace the encoder or encoder cable.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"v90": {
"t": "Zero mark and position error from the coarse synchronization",
"pg": 326,
"c": "After initializing the pole position using track C/D, Hall signals or pole position identification routine, the zero mark was detected outside the permissible range. For distance-coded encoders, the test is carried out after passing 2 zero marks. Fine synchronization was not carried out. Cause",
"r": "• Check that the encoder cables are routed in compliance with EMC. • Check the plug connections • If the Hall sensor is used as an equivalent for track C/D, check the connection. • Check the connection of track C or D. • Replace the encoder or encoder cable. SINAMICS V90, SIMOTICS S-1FL6 Operating Instructions, 05/2022, A5E37208830-010 Diagnostics 12.2 List of faults and alarms Remedy",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f31131",
"cat": "drive",
"type": "fault",
"codes": [
"F31131",
"31131"
],
"title": "엔코더 1: 증분/절대 위치 편차 과대",
"en": "Encoder 1: Deviation position incremental/absolute too large",
"sub": "S120 · V90",
"meaning": "증분 위치와 절대 위치의 차이가 허용치를 넘었습니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31131",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2701
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 327
}
],
"per": {
"s120": {
"t": "Encoder 1: Deviation position incremental/absolute too large",
"pg": 2701,
"c": "Absolute encoder: When cyclically reading the absolute position, an excessively high difference to the incremental position was detected. The absolute position that was read is rejected. Limit value for the deviation: - EnDat encoder: Is supplied from the encoder and is a minimum of 2 quadrants (e.g. EQI 1325 > 2 quadrants, EQN 1325 > 50 quadrants). - other encoders: 15 pulses = 60 quadrants. Incremental encoder: When the zero pulse is passed, a deviation in the incremental position was detected. For equidistant zero marks, the following applies: - The first zero mark passed supplies the reference point for all subsequent checks. The other zero marks must have n times the distance referred to the first zero mark. For distance-coded zero marks, the following applies: - the first zero mark pair supplies the reference point for all subsequent checks. The other zero mark pairs must have the expected distance to the first zero mark pair. Fault value (r0949, interpret decimal): Deviation in quadrants (1 pulse = 4 quadrants). See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- check that the encoder cables are routed in compliance with EMC. - check the plug connections. - replace the encoder or encoder cable. - check whether the coding disk is dirty or there are strong ambient magnetic fields. - adapt the parameter for the clearance between zero marks (p0425). - if message output above speed threshold, reduce filter time if necessary (p0438).",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"v90": {
"t": "Encoder 1: Deviation position incremental/absolute too large",
"pg": 327,
"c": "• Absolute encoder When cyclically reading the absolute position, an excessively high differ- ence to the incremental position was detected. The absolute position that was read is rejected. Limit value for the deviation: 15 pulses (60 quadrants). • Incremental encoder When the zero is passed, a deviation in the incremental position was detected. The first zero mark passed supplies the reference point for all subsequent checks. The other zero marks must have n times the distance referred to the first zero mark. Deviation in quadrants (1 pulse = 4 quad- rants).",
"r": "• Check that the encoder cables are routed in compliance with EMC. • Check the plug connections. • Replace the encoder or encoder cable. • Check whether the coding disk is dirty or there are strong ambient magnetic fields.",
"cls": "Actual posi- tion/speed value incorrect or not available (11)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f31142",
"cat": "drive",
"type": "fault",
"codes": [
"F31142",
"31142"
],
"title": "엔코더 1: 배터리 전압 오류",
"en": "Encoder 1: Battery voltage fault",
"sub": "S120",
"meaning": "절대값(멀티턴) 엔코더의 배터리 전압이 부족해 멀티턴 정보를 보증할 수 없습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "Servo: ENCODER (IASC/DCBRK, NONE, OFF1, OFF2, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31142",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2705
}
],
"per": {
"s120": {
"t": "Encoder 1: Battery voltage fault",
"pg": 2705,
"c": "When switched-off, the encoder uses a battery to back up the multiturn information. The battery voltage is no longer sufficient to check the multiturn information.",
"r": "Replace battery.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "Servo: ENCODER (IASC/DCBRK, NONE, OFF1, OFF2, OFF3, STOP2)",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": [],
"causes": [
"엔코더 배터리 소모",
"배터리 접점 불량"
],
"steps": [
"엔코더 배터리를 교체합니다.",
"교체 후 멀티턴 정보를 다시 확인하고 필요 시 재조정합니다."
],
"tia": "Startdrive → 엔코더 진단, 멀티턴 상태.",
"params": [],
"detail": 1
},
{
"id": "drive-f31150",
"cat": "drive",
"type": "fault",
"codes": [
"F31150",
"31150"
],
"title": "엔코더 1: 초기화 오류",
"en": "Encoder 1: Initialization error",
"sub": "S120 · V90",
"meaning": "p0404에 설정한 엔코더 기능을 실행할 수 없어 초기화에 실패했습니다. r0949을 16진수로 읽으면 고장 트랙이 표시됩니다(bit5 = C/D 트랙 등).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"models": [
"s120",
"v90"
],
"fam": "encoder",
"slug": "f31150",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2705
},
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 327
}
],
"per": {
"s120": {
"t": "Encoder 1: Initialization error",
"pg": 2705,
"c": "Encoder functionality selected in p0404 is not operating correctly. Fault value (r0949, interpret hexadecimal): Encoder malfunction. The bit assignment corresponds to that of p0404 (e.g. bit 5 set: Error track C/D). See also: p0404 (Encoder configuration effective), p0491 (Motor encoder fault response ENCODER)",
"r": "- Check that p0404 is correctly set. - check the encoder type used (incremental/absolute) and for SMCxx, the encoder cable. - if relevant, note additional fault messages that describe the fault in detail.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "Infeed: NONE",
"ack": "PULSE INHIBIT",
"d": "s120"
},
"v90": {
"t": "Initialization error",
"pg": 327,
"c": "Encoder functionality is not operating correctly.",
"r": "• Check the encoder type used (incremen- tal/absolute) and the encoder cable. • If relevant, note additional fault messages that describe the fault in detail.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "ENCODER",
"ack": "PULSE INHIBIT",
"d": "v90"
}
},
"kw": [],
"causes": [
"p0404 엔코더 구성 오류",
"엔코더 형식(증분/절대) 불일치",
"SMCxx 엔코더 케이블 불량",
"엔코더 교체·파킹 후 초기화 실패"
],
"steps": [
"p0404 설정이 실제 엔코더와 맞는지 확인합니다.",
"엔코더 형식과 SMCxx 케이블을 확인합니다.",
"r0949 비트로 어느 트랙인지 확인합니다.",
"함께 발생한 다른 엔코더 폴트를 확인합니다.",
"엔코더 교체 후 재 커미셔닝하고 리셋합니다."
],
"tia": "Startdrive → p0404, r0949, 엔코더 커미셔닝.",
"params": [
"p0404",
"r0949",
"p0491"
],
"detail": 1
},
{
"id": "drive-f31152",
"cat": "drive",
"type": "fault",
"codes": [
"F31152",
"31152"
],
"title": "엔코더 1: 최대 입력 주파수 초과",
"en": "Encoder 1: Maximum input frequency exceeded",
"sub": "S120",
"meaning": "엔코더 입력 주파수가 한계를 넘었습니다. 회전수·펄스 수를 확인합니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "Infeed: ENCODER (NONE, OFF1, OFF2)",
"ack": "PULSE INHIBIT",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31152",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2706
}
],
"per": {
"s120": {
"t": "Encoder 1: Maximum input frequency exceeded",
"pg": 2706,
"c": "The maximum input frequency of the encoder evaluation has been exceeded. Fault value (r0949, interpret decimal): Actual input frequency in Hz. See also: p0408",
"r": "- Reduce the speed. - Use an encoder with a lower pulse number (p0408).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "Infeed: ENCODER (NONE, OFF1, OFF2)",
"ack": "PULSE INHIBIT",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f31405",
"cat": "drive",
"type": "fault",
"codes": [
"F31405",
"31405"
],
"title": "엔코더 1: 평가부 온도 초과",
"en": "Encoder 1: Temperature in the encoder evaluation inadmissible",
"sub": "S120 · S210",
"meaning": "엔코더 평가 회로 온도가 한계를 넘었습니다.",
"cls": "Overtemperature of the electronic components (6)",
"react": "Infeed: NONE (OFF1, OFF2)",
"ack": "IMMEDIATELY (POWER ON)",
"models": [
"s120",
"s210"
],
"fam": "encoder",
"slug": "f31405",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2709
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 653
}
],
"per": {
"s120": {
"t": "Encoder 1: Temperature in the encoder evaluation inadmissible",
"pg": 2709,
"c": "The encoder evaluation for a motor with DRIVE-CLiQ has detected an inadmissible temperature. The fault threshold is 125 ° C. Alarm value (r2124, interpret decimal): Measured board/module temperature in 0.1 °C.",
"r": "Reduce the ambient temperature for the DRIVE-CLiQ connection of the motor.",
"cls": "Overtemperature of the electronic components (6)",
"rx": "Infeed: NONE (OFF1, OFF2)",
"ack": "IMMEDIATELY (POWER ON)",
"d": "s120"
},
"s210": {
"t": "Encoder 1: Temperature in the encoder evaluation exceeded",
"pg": 653,
"c": "An inadmissibly high temperature was detected in the encoder electronics or the encoder evaluation. Fault value (r0949, interpret hexadecimal): yyxxxx hex: yy = temperature sensor number, xxxx = measured module temperature in 0.1 °C.",
"r": "Reduce the ambient temperature for the DRIVE-CLiQ connection of the motor.",
"cls": "Overtemperature of the electronic components (6)",
"rx": "ENCODER",
"ack": "IMMEDIATELY",
"d": "s210"
}
},
"kw": []
},
{
"id": "drive-f31500",
"cat": "drive",
"type": "fault",
"codes": [
"F31500",
"31500"
],
"title": "엔코더 1: 위치 트래킹 범위 초과",
"en": "Encoder 1: Position tracking traversing range exceeded",
"sub": "S120",
"meaning": "위치 트래킹 허용 범위(회전 범위)를 넘었습니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31500",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2720
}
],
"per": {
"s120": {
"t": "Encoder 1: Position tracking traversing range exceeded",
"pg": 2720,
"c": "For a configured linear axis without modulo correction, the drive/encoder has exceeded the maximum possible traversing range. The value should be read in p0412 and interpreted as the number of motor revolutions. For p0411.0 = 1, the maximum traversing range for the configured linear axis is defined to be 64x (+/- 32x) of p0421. For p0411.3 = 1, the maximum traversing range for the configured linear axis is pre-set (default value) to the highest possible value and is +/-p0412/2 (rounded off to complete revolutions). The highest possible value depends on the pulse number (p0408) and the fine resolution (p0419).",
"r": "The fault should be resolved as follows: - select encoder commissioning (p0010 = 4). - reset the position tracking as follows (p0411.2 = 1). - de-select encoder commissioning (p0010 = 0). The fault should then be acknowledged and the absolute encoder adjusted.",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f31501",
"cat": "drive",
"type": "fault",
"codes": [
"F31501",
"31501"
],
"title": "엔코더 1: 위치 트래킹 허용창 초과",
"en": "Encoder 1: Position tracking encoder position outside tolerance window",
"sub": "S120",
"meaning": "위치 트래킹 창을 벗어났습니다. 기준점을 다시 잡아야 합니다.",
"cls": "Position/speed actual value incorrect or not available (11)",
"react": "Infeed: OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31501",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2720
}
],
"per": {
"s120": {
"t": "Encoder 1: Position tracking encoder position outside tolerance window",
"pg": 2720,
"c": "When powered down, the drive/encoder was moved through a distance greater than was parameterized in the tolerance window. It is possible that there is no longer any reference between the mechanical system and encoder. Fault value (r0949, interpret decimal): Deviation (difference) to the last encoder position in increments of the absolute value. The sign designates the traversing direction. Note: The deviation (difference) found is also displayed in r0477. See also: p0413 (Measuring gear position tracking tolerance window), r0477 (Measuring gear position difference)",
"r": "Reset the position tracking as follows: - select encoder commissioning (p0010 = 4). - reset the position tracking as follows (p0411.2 = 1). - de-select encoder commissioning (p0010 = 0). The fault should then be acknowledged and, if necessary, the absolute encoder adjusted (p2507). See also: p0010, p2507",
"cls": "Position/speed actual value incorrect or not available (11)",
"rx": "Infeed: OFF1 (NONE, OFF2)",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f31801",
"cat": "drive",
"type": "fault",
"codes": [
"F31801",
"31801"
],
"title": "엔코더 1 DRIVE-CLiQ: 라이프비트 없음",
"en": "Encoder 1 DRIVE-CLiQ: Sign-of-life missing",
"sub": "S120 · S210",
"meaning": "DRIVE-CLiQ 통신 라이프비트가 끊겼습니다. 케이블·전원을 확인합니다.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"react": "Infeed: OFF2 (NONE)",
"ack": "IMMEDIATELY",
"models": [
"s120",
"s210"
],
"fam": "encoder",
"slug": "f31801",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2722
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 653
}
],
"per": {
"s120": {
"t": "Encoder 1 DRIVE-CLiQ: Sign-of-life missing",
"pg": 2722,
"c": "A DRIVE-CLiQ communication error has occurred from the Control Unit to the encoder involved. Fault cause: 10 (= 0A hex): The sign-of-life bit in the receive telegram is not set. Note regarding the message value: The individual information is coded as follows in the message value (r0949/r2124): 0000yyxx hex: yy = component number, xx = error cause See also: p0491 (Motor encoder fault response ENCODER)",
"r": "- check the electrical cabinet design and cable routing for EMC compliance - replace the component involved. See also: p9916 (DRIVE-CLiQ data transfer error shutdown threshold slave)",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "Infeed: OFF2 (NONE)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Encoder 1 DRIVE-CLiQ: Sign-of-life missing",
"pg": 653,
"c": "A DRIVE-CLiQ communication error has occurred from the Control Unit to the encoder involved. Fault cause: 10 (= 0A hex): The sign-of-life bit in the receive telegram is not set. Note regarding the message value: The individual information is coded as follows in the message value (r0949/r2124): 0000yyxx hex: yy = component number, xx = error cause",
"r": "- check the electrical cabinet design and cable routing for EMC compliance - replace the component involved.",
"cls": "Internal (DRIVE-CLiQ) communication error (12)",
"rx": "ENCODER",
"ack": "IMMEDIATELY",
"d": "s210"
}
},
"kw": []
},
{
"id": "drive-f31805",
"cat": "drive",
"type": "fault",
"codes": [
"F31805",
"31805"
],
"title": "엔코더 1: EEPROM 체크섬 오류",
"en": "Encoder 1: EEPROM checksum error",
"sub": "S120 · S210",
"meaning": "엔코더 EEPROM 체크섬이 맞지 않습니다. 전원 재투입 후 반복되면 엔코더 교체를 검토합니다.",
"cls": "Hardware / software error (1)",
"react": "Infeed: OFF2 (NONE)",
"ack": "IMMEDIATELY",
"models": [
"s120",
"s210"
],
"fam": "encoder",
"slug": "f31805",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2724
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 654
}
],
"per": {
"s120": {
"t": "Encoder 1: EEPROM checksum error",
"pg": 2724,
"c": "Internal parameter data is corrupted. Fault value (r0949, interpret hexadecimal): 01: EEPROM access error. 02: Too many blocks in the EEPROM. See also: p0491 (Motor encoder fault response ENCODER)",
"r": "Replace the module.",
"cls": "Hardware / software error (1)",
"rx": "Infeed: OFF2 (NONE)",
"ack": "IMMEDIATELY",
"d": "s120"
},
"s210": {
"t": "Encoder 1: EEPROM checksum error",
"pg": 654,
"c": "Data in the EEPROM corrupted . Fault value (r0949, interpret hexadecimal): 01: EEPROM access error. 02: Too many blocks in the EEPROM.",
"r": "Replace the module.",
"cls": "Hardware/software error (1)",
"rx": "ENCODER",
"ack": "IMMEDIATELY",
"d": "s210"
}
},
"kw": []
},
{
"id": "drive-f31905",
"cat": "drive",
"type": "fault",
"codes": [
"F31905",
"31905"
],
"title": "엔코더 1: 파라미터 설정 오류",
"en": "Encoder 1: Parameterization error",
"sub": "S120",
"meaning": "엔코더 파라미터 조합이 맞지 않습니다.",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"react": "Infeed: OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"models": [
"s120"
],
"fam": "encoder",
"slug": "f31905",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2738
}
],
"per": {
"s120": {
"t": "Encoder 1: Parameterization error",
"pg": 2738,
"c": "A parameter of encoder 1 was detected as being incorrect. It is possible that the parameterized encoder type does not match the connected encoder. The parameter involved can be determined as follows: - determine the parameter number using the fault value (r0949). - determine the parameter index (p0187). Fault value (r0949, interpret decimal): yyyyxxxx dec: yyyy = supplementary information, xxxx = parameter xxxx = 421: For an EnDat/SSI encoder, the absolute position in the protocol must be less than or equal to 30 bits. yyyy = 0: No information available. yyyy = 1: The component does not support HTL level (p0405.1 = 0) combined with track monitoring A/B <> -A/B (p0405.2 = 1). yyyy = 2: A code number for an identified encoder has been entered into p0400, however, no identification was carried out. Please start a new encoder identification. yyyy = 3: A code number for an identified encoder has been entered into p0400, however, no identification was carried out. Please select a listed encoder in p0400 with a code number < 10000. yyyy = 4: This component does not support SSI encoders (p0404.9 = 1) without track A/B. yyyy = 5: For SQW encoder, value in p4686 greater than in p0425. yyyy =",
"r": "- check whether the connected encoder type matches the encoder that has been parameterized. - correct the parameter specified by the fault value (r0949) and p0187. - re parameter number = 314: - check the pole pair number and measuring gear ratio. The quotient of the \"pole pair number\" divided by the \"measuring gear ratio\" must be less than or equal to 1000 ((r0313 * p0433) / p0432 <= 1000).",
"cls": "Error in the parameterization / configuration / commissioning procedure (18)",
"rx": "Infeed: OFF2 (NONE, OFF1)",
"ack": "IMMEDIATELY",
"d": "s120"
}
},
"kw": []
},
{
"id": "drive-f31950",
"cat": "drive",
"type": "fault",
"codes": [
"F31950",
"31950"
],
"title": "엔코더 1: 내부 소프트웨어 오류",
"en": "Encoder 1: Internal software error",
"sub": "S120 · S210",
"meaning": "엔코더 평가부 내부 소프트웨어 오류입니다.",
"cls": "Hardware / software error (1)",
"react": "ENCODER (OFF2)",
"ack": "POWER ON",
"models": [
"s120",
"s210"
],
"fam": "encoder",
"slug": "f31950",
"src": [
{
"t": "SINAMICS S120/S150 List Manual (04/2014, 6SL3097-4AP00-0BP5)",
"u": "https://cache.industry.siemens.com/dl/files/911/99682911/att_863921/v1/S120_S150_List_Manual_LH1_0414_eng.pdf",
"pg": 2742
},
{
"t": "SINAMICS S210 Operating Instructions (06/2020, A5E41702836B)",
"u": "https://cache.industry.siemens.com/dl/files/874/109781874/att_1031957/v1/S210_1FK2_op_instr_en-US.pdf",
"pg": 661
}
],
"per": {
"s120": {
"t": "Encoder 1: Internal software error",
"pg": 2742,
"c": "An internal software error has occurred. Fault value (r0949, interpret decimal): The fault value contains information regarding the fault source. Only for internal Siemens troubleshooting.",
"r": "- If necessary, upgrade the firmware in the Sensor Module to a later version. - contact the Hotline.",
"cls": "Hardware / software error (1)",
"rx": "ENCODER (OFF2)",
"ack": "POWER ON",
"d": "s120"
},
"s210": {
"t": "Encoder 1: Internal software error",
"pg": 661,
"c": "An internal software error has occurred. Fault value (r0949, interpret decimal): The fault value contains information regarding the fault source. Only for internal Siemens troubleshooting.",
"r": "- if necessary, upgrade the firmware in the Sensor Module to a later version. - contact Technical Support.",
"cls": "Hardware/software error (1)",
"rx": "ENCODER",
"ack": "POWER ON",
"d": "s210"
}
},
"kw": []
},
{
"id": "drive-f35",
"cat": "drive",
"type": "fault",
"codes": [
"F35"
],
"title": "V20: 자동재시동 횟수 초과",
"en": "Maximum number of auto restart",
"sub": "V20",
"meaning": "재시동 횟수(P1211)를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f35",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Maximum number of auto restart",
"pg": 36,
"c": "",
"r": "Increase the number of restart attempts (P1211).",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f350",
"cat": "drive",
"type": "fault",
"codes": [
"F350"
],
"title": "V20: 구성 벡터 실패",
"en": "Configuration vector for the",
"sub": "V20",
"meaning": "r0949 값에 따라 파워모듈 형식 일치 여부를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f350",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "Configuration vector for the",
"pg": 37,
"c": "",
"r": "Take the respective actions depending on the fault value in r0949: • r0949 = 1, 2, 11, 12, or r0949 > 1000: Internal failures that cannot be fixed. Contact service department. • r0949 = 13: Make sure the right power module is fitted. Note: Fault needs power-cycle to be acknowledged.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f395",
"cat": "drive",
"type": "fault",
"codes": [
"F395"
],
"title": "V20: 승인시험/확인 대기",
"en": "Acceptance test/confirmation",
"sub": "V20",
"meaning": "현재 파라미터 세트를 확인하고 고장을 해제합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f395",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "Acceptance test/confirmation",
"pg": 37,
"c": "",
"r": "The current parameter set needs to be checked and confirmed by clearing the fault.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f4",
"cat": "drive",
"type": "fault",
"codes": [
"F4"
],
"title": "V20: 컨버터 과열",
"en": "Converter overtemperature",
"sub": "V20",
"meaning": "V20 컨버터 과열입니다. 부하·펄스 주파수·주변 온도·팬을 확인합니다.",
"cls": "",
"react": "",
"ack": "IMMEDIATELY",
"models": [
"v20"
],
"fam": "v20",
"slug": "f4",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 35
}
],
"per": {
"v20": {
"t": "Converter overtemperature",
"pg": 35,
"c": "",
"r": "Check the following: • Load or load cycle too high? • Motor power (P0307) must match converter power (r0206) • Pulse frequency must be set to default value • Surrounding temperature too high? • Fan must turn when converter is running",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": [],
"causes": [
"부하·부하 사이클 과대",
"모터 출력과 컨버터 용량 불일치",
"펄스 주파수가 기본값이 아님",
"주변 온도 높음",
"팬 미회전"
],
"steps": [
"부하 사이클을 확인합니다.",
"모터 용량(P0307)과 컨버터(r0206)를 비교합니다.",
"펄스 주파수를 기본값으로 되돌립니다.",
"주변 온도와 팬 회전을 확인합니다.",
"식힌 뒤 리셋합니다."
],
"tia": "V20 BOP에서 r0037(온도) 확인.",
"params": [
"P0307",
"r0206"
],
"detail": 1
},
{
"id": "drive-f41",
"cat": "drive",
"type": "fault",
"codes": [
"F41"
],
"title": "V20: 모터 데이터 식별 실패",
"en": "Motor data identification failure",
"sub": "V20",
"meaning": "모터 접속·정격(P0304~P0311)·결선(성형/델타)을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f41",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Motor data identification failure",
"pg": 36,
"c": "",
"r": "Check the following: • r0949 = 0: is the motor connected to the converter? • r0949 = 1 ... 49: are the motor data in P0304 ... P0311 correct? • Check what type of motor wiring is required (star, delta).",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f410",
"cat": "drive",
"type": "fault",
"codes": [
"F410"
],
"title": "V20: 캐비테이션 보호 동작",
"en": "Cavitation protection failure",
"sub": "V20",
"meaning": "캐비테이션 임계(P2361)·지연·센서 피드백을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f410",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "Cavitation protection failure",
"pg": 37,
"c": "",
"r": "If cavitation is not occurring, reduce the cavitation threshold P2361, or increase the cavitation protection delay. Ensure sensor feedback is working.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f452",
"cat": "drive",
"type": "fault",
"codes": [
"F452"
],
"title": "V20: 부하 감시 트립",
"en": "Load monitoring trip",
"sub": "V20",
"meaning": "구동계 걸림·파손·윤활 상태와 감시 파라미터를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f452",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "Load monitoring trip",
"pg": 37,
"c": "",
"r": "Check the following: • No breakage, seizure or obstruction of converter train. • Apply lubrication if required. If using an external speed sensor, check the following parameters for correct function: - P2192 (delay time for permitted deviation) - P2182 (threshold frequency f1) - P2183 (threshold frequency f2) - P2184 (threshold frequency f3) If using a specific torque/speed range, check parameters: - P2182 (threshold frequency 1) - P2183 (threshold frequency 2) - P2184 (threshold frequency 3) - P2185 (upper torque threshold 1) - P2186 (lower torque threshold 1) - P2187 (upper torque threshold 2) - P2188 (lower torque threshold 2) - P2189 (upper torque threshold 3) - P2190 (lower torque threshold 3) - P2192 (delay time for permitted deviation) 35",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f5",
"cat": "drive",
"type": "fault",
"codes": [
"F5"
],
"title": "V20: 컨버터 I2t",
"en": "Converter I2t",
"sub": "V20",
"meaning": "V20 컨버터 I2t 과부하입니다. 과부하율 r0036이 I2t 경고(P0294)보다 낮아질 때까지 리셋되지 않습니다.",
"cls": "",
"react": "",
"ack": "과부하 해소 후",
"models": [
"v20"
],
"fam": "v20",
"slug": "f5",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 35
}
],
"per": {
"v20": {
"t": "Converter I2t",
"pg": 35,
"c": "",
"r": "Check the following: • Load cycle must lie within specified limits. • Motor power (P0307) must match converter power (r0206) Note: F5 cannot be cleared until the converter overload utilization (r0036) is lower than the converter I2t warning (P0294).",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": [],
"causes": [
"부하 사이클 초과",
"모터 용량과 컨버터 용량 불일치"
],
"steps": [
"부하 사이클이 허용 범위인지 확인합니다.",
"모터 용량(P0307)과 컨버터(r0206)를 비교합니다.",
"r0036이 P0294보다 낮아질 때까지 기다린 뒤 리셋합니다."
],
"tia": "V20 BOP에서 r0036, P0294 확인.",
"params": [
"r0036",
"P0294"
],
"detail": 1
},
{
"id": "drive-f51",
"cat": "drive",
"type": "fault",
"codes": [
"F51"
],
"title": "V20: 파라미터 EEPROM 오류",
"en": "Parameter EEPROM fault",
"sub": "V20",
"meaning": "전원 재투입, 필요 시 공장초기화(P0970=31) 후 재설정합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f51",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Parameter EEPROM fault",
"pg": 36,
"c": "",
"r": "• Must be power-cycled to cancel this bug as some parameters may not be read correctly. • Factory reset (P0970 = 31) and new parameterization, if power- cycle does not remove fault. • Change some parameters back to default values if the EEPROM is full, then power-cycle. • Change converter.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f52",
"cat": "drive",
"type": "fault",
"codes": [
"F52"
],
"title": "V20: 컨버터 소프트웨어 오류",
"en": "Converter software fault",
"sub": "V20",
"meaning": "전원 재투입 후 반복되면 기술지원을 요청합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f52",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Converter software fault",
"pg": 36,
"c": "",
"r": "• Power-cycle converter. • Contact service department or change converter.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f52904",
"cat": "drive",
"type": "fault",
"codes": [
"F52904",
"52904"
],
"title": "제어 모드 변경",
"en": "Control mode change",
"sub": "V90",
"meaning": "제어 모드가 변경됐습니다. 설정을 확인하고 다시 운전합니다.",
"cls": "General drive fault (19)",
"react": "OFF2",
"ack": "POWER ON",
"models": [
"v90"
],
"fam": "encoder",
"slug": "f52904",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 327
}
],
"per": {
"v90": {
"t": "Control mode change",
"pg": 327,
"c": "When the control mode is changed, the drive must be saved and restarted.",
"r": "Save and restart the drive.",
"cls": "General drive fault (19)",
"rx": "OFF2",
"ack": "POWER ON",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f52980",
"cat": "drive",
"type": "fault",
"codes": [
"F52980",
"52980"
],
"title": "절대값 엔코더 모터 변경됨",
"en": "Absolute encoder motor changed",
"sub": "V90",
"meaning": "모터에 붙은 절대값 엔코더가 바뀌었습니다. 재조정이 필요합니다.",
"cls": "General drive fault (19)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "encoder",
"slug": "f52980",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 327
}
],
"per": {
"v90": {
"t": "Absolute encoder motor changed",
"pg": 327,
"c": "The servo motor with an absolute encoder is changed. For example, the actual motor ID is different from the commissioned motor ID.",
"r": "The servo motor will be automatically config- ured after the following measures have been implemented: • Acknowledge the fault firstly and then save the newly commissioned parameters to the drive ROM",
"cls": "General drive fault (19)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f52981",
"cat": "drive",
"type": "fault",
"codes": [
"F52981",
"52981"
],
"title": "절대값 엔코더 모터 불일치",
"en": "Absolute encoder motor mismatched",
"sub": "V90",
"meaning": "절대값 엔코더와 모터 데이터가 맞지 않습니다.",
"cls": "General drive fault (19)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "encoder",
"slug": "f52981",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 327
}
],
"per": {
"v90": {
"t": "Absolute encoder motor mismatched",
"pg": 327,
"c": "Connected absolute encoder motor can- not be operated. The servo drive in use does not support the Motor ID. Cause",
"r": "Use a suitable absolute encoder motor. 325 Remedy",
"cls": "General drive fault (19)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f52983",
"cat": "drive",
"type": "fault",
"codes": [
"F52983",
"52983"
],
"title": "엔코더 미검출",
"en": "No encoder detected",
"sub": "V90",
"meaning": "V90: 사용 중인 서보 드라이브가 엔코더리스 운전을 지원하지 않는데 엔코더가 감지되지 않았습니다.",
"cls": "General drive fault (19)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "encoder",
"slug": "f52983",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 328
}
],
"per": {
"v90": {
"t": "No encoder detected",
"pg": 328,
"c": "The servo drive in use does not support encoderless operation.",
"r": "• Check the encoder cable connection be- tween the servo drive and the servo mo- tor. • Use a servo motor with encoder.",
"cls": "General drive fault (19)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": [],
"causes": [
"엔코더 케이블 미연결·단선",
"엔코더 없는 모터 사용"
],
"steps": [
"서보 드라이브와 모터 사이 엔코더 케이블 연결을 확인합니다.",
"엔코더가 있는 서보 모터를 사용합니다."
],
"tia": "V-ASSISTANT → 드라이브/모터 구성 확인.",
"params": [],
"detail": 1
},
{
"id": "drive-f52984",
"cat": "drive",
"type": "fault",
"codes": [
"F52984",
"52984"
],
"title": "증분 엔코더 모터 미구성",
"en": "Incremental encoder motor not configured",
"sub": "V90",
"meaning": "증분형 엔코더 모터가 구성되지 않았습니다.",
"cls": "General drive fault (19)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "encoder",
"slug": "f52984",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 328
}
],
"per": {
"v90": {
"t": "Incremental encoder motor not configured",
"pg": 328,
"c": "• Commissioning of the servo motor has failed. • The incremental encoder motor is connected but fails to commission.",
"r": "Configure the motor ID by setting the parame- ter p29000.",
"cls": "General drive fault (19)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f52985",
"cat": "drive",
"type": "fault",
"codes": [
"F52985",
"52985"
],
"title": "절대값 엔코더 모터 오류",
"en": "Absolute encoder motor wrong",
"sub": "V90",
"meaning": "절대값 엔코더 모터 데이터가 잘못됐습니다.",
"cls": "General drive fault (19)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "encoder",
"slug": "f52985",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 328
}
],
"per": {
"v90": {
"t": "Absolute encoder motor wrong",
"pg": 328,
"c": "• Motor ID is downloaded wrong during manufacture. • The firmware of the servo drive does not support the Motor ID.",
"r": "• Update the firmware. • Use a correct absolute encoder motor.",
"cls": "General drive fault (19)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f52987",
"cat": "drive",
"type": "fault",
"codes": [
"F52987",
"52987"
],
"title": "절대값 엔코더 교체됨",
"en": "Absolute encoder replaced",
"sub": "V90",
"meaning": "절대값 엔코더가 교체되어 재조정이 필요합니다.",
"cls": "General drive fault (19)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "encoder",
"slug": "f52987",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 328
}
],
"per": {
"v90": {
"t": "Absolute encoder replaced",
"pg": 328,
"c": "Incorrect absolute encoder data.",
"r": "Contact the Hotline. Remedy",
"cls": "General drive fault (19)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f6",
"cat": "drive",
"type": "fault",
"codes": [
"F6"
],
"title": "V20: 칩 온도 상승",
"en": "Chip temperature rise exceeds",
"sub": "V20",
"meaning": "부하 스텝이 크거나 램프가 짧습니다. P0290 설정을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f6",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 35
}
],
"per": {
"v20": {
"t": "Chip temperature rise exceeds",
"pg": 35,
"c": "",
"r": "Check the following: • Load or load step too high? • Increase ramp-up time (P1120). • Motor power (P0307) must match converter power (r0206). • Use setting P0290 = 0 or 2 for preventing F6.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f60",
"cat": "drive",
"type": "fault",
"codes": [
"F60"
],
"title": "V20: ASIC 타임아웃",
"en": "Asic timeout",
"sub": "V20",
"meaning": "EMC 문제 또는 하드웨어 결함입니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f60",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Asic timeout",
"pg": 36,
"c": "",
"r": "If the fault appears sporadically due to communication failure with EMC problems: • Check and if necessary improve EMC • Use EMC filter If the fault appears immediately when mains voltage is applied and ON command is given: • Contact service department or change converter",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f61",
"cat": "drive",
"type": "fault",
"codes": [
"F61"
],
"title": "V20: SD카드 파라미터 복제 실패",
"en": "SD card parameter cloning failed",
"sub": "V20",
"meaning": "r0949 값에 따라 SD카드 형식·파일 경로를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f61",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "SD card parameter cloning failed",
"pg": 36,
"c": "",
"r": "Take the respective actions depending on the fault value in r0949: • r0949 = 0: Use an SD card with FAT16 or FAT32 format, or fit an SD card to the converter. • r0949 = 1: Check the SD card (for example, is the card memory full?) - format the card again to FAT16 or FAT32. • r0949 = 2: Put the correct named file in the correct directory /USER/SINAMICS/DATA. • r0949 = 3: Make sure file is accessible - recreate file if possible. • r0949 = 4: File has been changed - recreate file.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f62",
"cat": "drive",
"type": "fault",
"codes": [
"F62"
],
"title": "V20: 파라미터 복제 내용 무효",
"en": "Parameter cloning contents invalid",
"sub": "V20",
"meaning": "다시 복제하고 완료 여부를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f62",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Parameter cloning contents invalid",
"pg": 36,
"c": "",
"r": "Recopy and ensure operation completes.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f63",
"cat": "drive",
"type": "fault",
"codes": [
"F63"
],
"title": "V20: 파라미터 복제 호환 불가",
"en": "Parameter cloning contents",
"sub": "V20",
"meaning": "호환되는 컨버터 형식에서 복제해야 합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f63",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Parameter cloning contents",
"pg": 36,
"c": "",
"r": "Ensure clone from compatible converter type.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f64",
"cat": "drive",
"type": "fault",
"codes": [
"F64"
],
"title": "V20: 시동 중 자동 복제 시도",
"en": "Converter attempted to do an",
"sub": "V20",
"meaning": "카드 유무와 P8458 설정을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f64",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "Converter attempted to do an",
"pg": 36,
"c": "",
"r": "If an automatic clone is required: • Insert the SD card with correct file and power-cycle. If no automatic clone is required: • Remove the card if not needed and power-cycle. • Reset P8458 = 0 and power-cycle. Note: Fault can only be cleared by a power-cycle.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f70",
"cat": "drive",
"type": "fault",
"codes": [
"F70"
],
"title": "V20: I/O 확장모듈 통신 오류",
"en": "I/O Extension Module",
"sub": "V20",
"meaning": "모듈 재장착 후 리셋합니다. 반복되면 교체합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f70",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "I/O Extension Module",
"pg": 36,
"c": "",
"r": "Reconnect the module and check whether it is operating correctly. Acknowledge the fault. If the fault persists, replace the module.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f7085",
"cat": "drive",
"type": "fault",
"codes": [
"F7085",
"7085"
],
"title": "제어 파라미터 변경됨",
"en": "Open-loop/closedloop control parameters changed",
"sub": "V90",
"meaning": "개루프/폐루프 제어 파라미터가 변경되어 재시동이 필요합니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7085",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 314
}
],
"per": {
"v90": {
"t": "Open-loop/closedloop control parameters changed",
"pg": 314,
"c": "Open-loop/closed-loop control parameters have had to be changed for the following reasons: • As a result of other parameters, they have exceeded the dynamic limits. • They cannot be used due to the fact that the hardware detected not having certain features.",
"r": "It is not necessary to change the parameters as they have already been correctly limited.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7090",
"cat": "drive",
"type": "fault",
"codes": [
"F7090",
"7090"
],
"title": "상한 토크 한계 < 하한 토크 한계",
"en": "Drive: Upper torque limit less than the lower torque limit",
"sub": "V90",
"meaning": "토크 상·하한 설정이 뒤집혔습니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7090",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 314
}
],
"per": {
"v90": {
"t": "Drive: Upper torque limit less than the lower torque limit",
"pg": 314,
"c": "The upper torque limit is lower than the lower torque limit.",
"r": "The upper torque limit (p29050) must be ≥ lower torque limit (p29051)",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7093",
"cat": "drive",
"type": "fault",
"codes": [
"F7093",
"7093"
],
"title": "테스트 신호 오류",
"en": "Drive: Test signal error",
"sub": "V90",
"meaning": "테스트 신호(진단용)에서 오류가 발생했습니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF3",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7093",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 314
}
],
"per": {
"v90": {
"t": "Drive: Test signal error",
"pg": 314,
"c": "The limit rotation of the motor (p29027) is inappropriate.",
"r": "Modify the value of parameter p29027.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF3",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f71",
"cat": "drive",
"type": "fault",
"codes": [
"F71"
],
"title": "V20: USS 설정값 오류(RS232)",
"en": "USS setpoint fault (on RS232)",
"sub": "V20",
"meaning": "RS232 USS 마스터를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f71",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "USS setpoint fault (on RS232)",
"pg": 36,
"c": "",
"r": "Check USS master on RS232.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f72",
"cat": "drive",
"type": "fault",
"codes": [
"F72"
],
"title": "V20: USS/Modbus 설정값 오류(RS485)",
"en": "USS/MODBUS setpoint fault (on",
"sub": "V20",
"meaning": "RS485 마스터와 배선을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f72",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 36
}
],
"per": {
"v20": {
"t": "USS/MODBUS setpoint fault (on",
"pg": 36,
"c": "",
"r": "Check USS/MODBUS master on RS485. SINAMICS V20 Converter A5E52951737A AB, 12/2024 Remedy",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f7403",
"cat": "drive",
"type": "fault",
"codes": [
"F7403",
"7403"
],
"title": "DC링크 하한 전압 도달",
"en": "Lower DC link voltage threshold reached",
"sub": "V90",
"meaning": "DC링크 전압이 하한 임계에 도달했습니다.",
"cls": "Infeed faulted (13)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7403",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 314
}
],
"per": {
"v90": {
"t": "Lower DC link voltage threshold reached",
"pg": 314,
"c": "The DC link voltage monitoring is active and the lower DC link voltage threshold was reached in the \"Operation\" state. Cause",
"r": "• Check the line supply voltage. • Check the infeed. • Reduce the lower DC link threshold. • Switch out (disable) the DC link voltage monitoring. SINAMICS V90, SIMOTICS S-1FL6 Operating Instructions, 05/2022, A5E37208830-010 Diagnostics 12.2 List of faults and alarms Remedy",
"cls": "Infeed faulted (13)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7442",
"cat": "drive",
"type": "fault",
"codes": [
"F7442",
"7442"
],
"title": "LR: 멀티턴이 모듈로 범위와 불일치",
"en": "LR: multi-turn does not match the modulo range",
"sub": "V90",
"meaning": "멀티턴 값이 모듈로 범위와 맞지 않습니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7442",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 316
}
],
"per": {
"v90": {
"t": "LR: multi-turn does not match the modulo range",
"pg": 316,
"c": "The ratio between the multi-turn resolu- tion and the modulo range (p29246) is not an integer number. This results in the adjustment being set back, as the position actual value cannot be reproduced after power-off/power-on.",
"r": "Make the ratio between the multi-turn resolu- tion and the modulo range an integer num- ber. The ratio v is calculated as follows: • Motor encoder without position tracking (p29243 = 0): – For multi-turn encoders: v = (4096 * p29247 * p29248)/(p29249 * p29246) – For single-turn encoders: v = (p29247 * p29248)/(p29249 * p29246) • Motor encoder with position tracking (p29243 = 1): v = (p29244 * 29247)/p29246",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7443",
"cat": "drive",
"type": "fault",
"codes": [
"F7443",
"7443"
],
"title": "기준점 좌표가 허용 범위 밖",
"en": "Reference point coordinate not in the permissible range",
"sub": "V90",
"meaning": "기준점(reference point) 좌표가 허용 범위를 벗어났습니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7443",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 316
}
],
"per": {
"v90": {
"t": "Reference point coordinate not in the permissible range",
"pg": 316,
"c": "The reference point coordinate received when adjusting the encoder via connector input p2599 lies outside the half of the encoder range and cannot be set as actual axis position. Fault value (r0949, interpret decimal): Maximum permissible value for the refer- ence point coordinate.",
"r": "Set the reference point coordinate to a lower value than specified in the fault value. See also: p2599 (EPOS reference point coor- dinate value) For a motor with an absolute encoder, the maximum permissible encoder range is calcu- lated by the following formula: • For multi-turn encoders: (4096 * p29247) / 2 • For single-turn encoders: p29247 / 2",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7450",
"cat": "drive",
"type": "fault",
"codes": [
"F7450",
"7450"
],
"title": "정지 감시 동작",
"en": "Standstill monitoring has responded",
"sub": "V90",
"meaning": "정지 감시(standstill monitoring)가 동작했습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7450",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 317
}
],
"per": {
"v90": {
"t": "Standstill monitoring has responded",
"pg": 317,
"c": "After the standstill monitoring time ex- pired, the drive left the standstill window. • Position loop gain too low. • Position loop gain too high (instabil- ity/oscillation). • Mechanical overload. • Connecting cable, motor/drive con- verter incorrect (phase missing, inter- change). • Tracking mode is not activated with POS_STW.0 (telegram 110) or POS_STW2.0 (telegram 111).",
"r": "Check the causes and resolve.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7451",
"cat": "drive",
"type": "fault",
"codes": [
"F7451",
"7451"
],
"title": "위치 감시 동작",
"en": "Position monitoring has responded",
"sub": "V90",
"meaning": "위치 감시가 동작했습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7451",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 317
}
],
"per": {
"v90": {
"t": "Position monitoring has responded",
"pg": 317,
"c": "When the position monitoring time (p2545) expired, the drive had still not reached the positioning window (p2544). • Positioning window parameterized too small (p2544). • Position monitoring time parameter- ized too short (p2545). • Position loop gain is too low. • Position loop gain is too high (instabil- ity/oscillation). • Drive mechanically locked.",
"r": "Check the causes and resolve.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7453",
"cat": "drive",
"type": "fault",
"codes": [
"F7453",
"7453"
],
"title": "실제 위치값 전처리 오류",
"en": "Position actual value preprocessing error",
"sub": "V90",
"meaning": "위치 실제값 전처리에서 오류가 났습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7453",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 317
}
],
"per": {
"v90": {
"t": "Position actual value preprocessing error",
"pg": 317,
"c": "An error has occurred during the position actual value preprocessing. Cause",
"r": "Check the encoder for the position actual value preprocessing. 315 Remedy",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7458",
"cat": "drive",
"type": "fault",
"codes": [
"F7458",
"7458"
],
"title": "EPOS: 기준 캠 미검출",
"en": "EPOS: Reference cam not found",
"sub": "V90",
"meaning": "V90 EPOS: 기준점 복귀 시 기준 캠을 찾지 못하고 최대 이동거리를 넘었습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7458",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 318
}
],
"per": {
"v90": {
"t": "EPOS: Reference cam not found",
"pg": 318,
"c": "After starting the search for reference, the axis moved through the maximum per- missible distance to search for the refer- ence cam without actually finding the reference cam.",
"r": "• Check the \"reference cam\" input. • Check the maximum permissible distance to the reference cam (p2606). See also: p2606 (EPOS search for reference reference cam maximum distance)",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": [],
"causes": [
"기준 캠 센서 신호 없음",
"p2606 최대 탐색 거리가 짧음",
"캠 위치가 이동 범위 밖"
],
"steps": [
"기준 캠 입력(DI) 신호를 확인합니다.",
"p2606 최대 탐색 거리를 확인합니다.",
"캠과 센서 위치를 확인합니다."
],
"tia": "V-ASSISTANT → EPOS 파라미터, DI 모니터.",
"params": [
"p2606"
],
"detail": 1
},
{
"id": "drive-f7459",
"cat": "drive",
"type": "fault",
"codes": [
"F7459",
"7459"
],
"title": "영점(Z상) 미검출",
"en": "Zero mark not detected",
"sub": "V90",
"meaning": "영점 신호가 검출되지 않습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7459",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 318
}
],
"per": {
"v90": {
"t": "Zero mark not detected",
"pg": 318,
"c": "After leaving the reference cam, the axis has traversed the maximum permissible distance (p2609) between the reference cam and the zero mark without finding the zero mark.",
"r": "• Check the encoder regarding zero mark. • Check the maximum permissible distance between the reference cam and zero mark (p2609). • Use an external encoder zero mark (equiv- alent zero mark). See also: p2609 (EPOS search for reference max distance ref cam and zero mark)",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7460",
"cat": "drive",
"type": "fault",
"codes": [
"F7460",
"7460"
],
"title": "EPOS: 기준 캠 종료 미검출",
"en": "EPOS: End of reference cam not found",
"sub": "V90",
"meaning": "기준 캠 종료 신호를 찾지 못했습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7460",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 318
}
],
"per": {
"v90": {
"t": "EPOS: End of reference cam not found",
"pg": 318,
"c": "During the search for reference, when the axis reached the zero mark it also reached the end of the traversing range without detecting an edge at the binector input \"reference cam\". Maximum traversing range: -2147483648 [LU] ... -2147483647 [LU]",
"r": "• Check the \"reference cam\" input. • Repeat the search for reference.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7464",
"cat": "drive",
"type": "fault",
"codes": [
"F7464",
"7464"
],
"title": "EPOS: 이동 블록이 일관되지 않음",
"en": "EPOS: Traversing block is inconsistent",
"sub": "V90",
"meaning": "이동 블록(traversing block) 설정이 서로 맞지 않습니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7464",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 318
}
],
"per": {
"v90": {
"t": "EPOS: Traversing block is inconsistent",
"pg": 318,
"c": "The traversing block does not contain valid information. Alarm value: Number of the traversing block with inva- lid information.",
"r": "Check the traversing block and where rele- vant, take into consideration alarms that are present.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7475",
"cat": "drive",
"type": "fault",
"codes": [
"F7475",
"7475"
],
"title": "EPOS: 목표 위치 < 이송 범위 시작",
"en": "EPOS: Target position < start of traversing range",
"sub": "V90",
"meaning": "목표 위치가 이송 범위 시작보다 작습니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7475",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 318
}
],
"per": {
"v90": {
"t": "EPOS: Target position < start of traversing range",
"pg": 318,
"c": "The target position for relative traversing lies outside the traversing range.",
"r": "Correct the target position.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7476",
"cat": "drive",
"type": "fault",
"codes": [
"F7476",
"7476"
],
"title": "EPOS: 목표 위치 > 이송 범위 끝",
"en": "EPOS: Target position > end of the traversing range",
"sub": "V90",
"meaning": "목표 위치가 이송 범위 끝보다 큽니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7476",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 318
}
],
"per": {
"v90": {
"t": "EPOS: Target position > end of the traversing range",
"pg": 318,
"c": "The target position for relative traversing lies outside the traversing range. Cause",
"r": "Correct the target position. SINAMICS V90, SIMOTICS S-1FL6 Operating Instructions, 05/2022, A5E37208830-010 Diagnostics 12.2 List of faults and alarms Remedy",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7481",
"cat": "drive",
"type": "fault",
"codes": [
"F7481",
"7481"
],
"title": "EPOS: 축 위치 < 소프트웨어 리밋(-)",
"en": "EPOS: Axis position < software limit switch minus",
"sub": "V90",
"meaning": "축 위치가 소프트웨어 리밋 마이너스보다 작습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7481",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 319
}
],
"per": {
"v90": {
"t": "EPOS: Axis position < software limit switch minus",
"pg": 319,
"c": "The actual position of the axis is less than the position of the software limit switch minus.",
"r": "• Correct the target position. • Change software limit switch minus (CI: p2580). See also: p2580 (EPOS software limit switch minus), p2582 (EPOS software limit switch activation)",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7482",
"cat": "drive",
"type": "fault",
"codes": [
"F7482",
"7482"
],
"title": "EPOS: 축 위치 > 소프트웨어 리밋(+)",
"en": "EPOS: Axis position > software limit switch plus",
"sub": "V90",
"meaning": "축 위치가 소프트웨어 리밋 플러스보다 큽니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7482",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 319
}
],
"per": {
"v90": {
"t": "EPOS: Axis position > software limit switch plus",
"pg": 319,
"c": "The actual position of the axis is greater than the position of the software limit switch plus.",
"r": "• Correct the target position. • Change software limit switch plus (CI: p2581). See also: p2580 (EPOS software limit switch minus), p2582 (EPOS software limit switch activation)",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7484",
"cat": "drive",
"type": "fault",
"codes": [
"F7484",
"7484"
],
"title": "EPOS: 고정 스톱이 감시창 밖",
"en": "EPOS: Fixed stop outside the monitoring window",
"sub": "V90",
"meaning": "고정 스톱 위치가 감시 창을 벗어났습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7484",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 319
}
],
"per": {
"v90": {
"t": "EPOS: Fixed stop outside the monitoring window",
"pg": 319,
"c": "In the \"fixed stop reached\" state, the axis has moved outside the defined monitor- ing window (p2635).",
"r": "• Check the monitoring window (p2635). • Check the mechanical system.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7485",
"cat": "drive",
"type": "fault",
"codes": [
"F7485",
"7485"
],
"title": "EPOS: 고정 스톱 미도달",
"en": "EPOS: Fixed stop not reached",
"sub": "V90",
"meaning": "고정 스톱에 도달하지 못했습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7485",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 319
}
],
"per": {
"v90": {
"t": "EPOS: Fixed stop not reached",
"pg": 319,
"c": "In a traversing block with the task FIXED STOP, the end position was reached with- out detecting a fixed stop.",
"r": "• Check the traversing block and locate the target position further into the workpiece. • Check the \"fixed stop reached\" control signal. • If required, reduce the maximum follow- ing error window to detect the fixed stop (p2634).",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7490",
"cat": "drive",
"type": "fault",
"codes": [
"F7490",
"7490"
],
"title": "이송 중 인에이블 해제",
"en": "Enable signal withdrawn while traversing",
"sub": "V90",
"meaning": "이송 중 인에이블 신호가 끊겼습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7490",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 319
}
],
"per": {
"v90": {
"t": "Enable signal withdrawn while traversing",
"pg": 319,
"c": "• For a standard assignment, another fault may have occurred as a result of withdrawing the enable signals. • The drive is in the \"switching on inhib- ited\" state (for a standard assignment). Cause",
"r": "• Set the enable signals or check the cause of the fault that first occurred and then re- sult (for a standard assignment). • Check the assignment to enable the basic positioning function. 317 Remedy",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7491",
"cat": "drive",
"type": "fault",
"codes": [
"F7491",
"7491"
],
"title": "STOP 캠 마이너스 도달",
"en": "STOP cam minus reached",
"sub": "V90",
"meaning": "STOP 캠(-)에 도달했습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF3",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7491",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 320
}
],
"per": {
"v90": {
"t": "STOP cam minus reached",
"pg": 320,
"c": "The STOP cam minus was reached. For a positive traversing direction, the STOP cam minus was reached, i.e. the wiring of the STOP cam is incorrect.",
"r": "• Leave the STOP cam minus in the positive traversing direction and return the axis to the valid traversing range. • Check the wiring of the STOP cam.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF3",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7492",
"cat": "drive",
"type": "fault",
"codes": [
"F7492",
"7492"
],
"title": "STOP 캠 플러스 도달",
"en": "STOP cam plus reached",
"sub": "V90",
"meaning": "STOP 캠(+)에 도달했습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF3",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7492",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 320
}
],
"per": {
"v90": {
"t": "STOP cam plus reached",
"pg": 320,
"c": "The STOP cam plus was reached. For a negative traversing direction, the STOP cam plus was reached, i.e. the wir- ing of the STOP cam is incorrect.",
"r": "• Leave the STOP cam plus in the negative traversing direction and return the axis to the valid traversing range. • Check the wiring of the STOP cam.",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF3",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7493",
"cat": "drive",
"type": "fault",
"codes": [
"F7493",
"7493"
],
"title": "LR: 위치 실제값 범위 오버플로",
"en": "LR: Overflow of the value range for position actual value",
"sub": "V90",
"meaning": "위치 실제값이 표현 범위를 넘었습니다.",
"cls": "Applica- tion/technological function faulty (17)",
"react": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7493",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 320
}
],
"per": {
"v90": {
"t": "LR: Overflow of the value range for position actual value",
"pg": 320,
"c": "The value range (-2147483648 ... 2147483647) for the position actual value representation was exceeded. When the overflow occurs, the \"refer- enced\" or \"adjustment absolute measuring system\" status is reset. • The position actual value (r2521) has exceeded the value range. • The encoder position actual value has exceeded the value range. • The maximum encoder value times the factor to convert the absolute position from increments to length units (LU) has exceeded the value range for dis- playing the position actual value.",
"r": "If required, reduce the traversing range or position resolution p29247. Note for case = 3: If the value for the maximum possible abso- lute position (LU) is greater than 4294967296, then it is not possible to make an adjustment due to an overflow. For rotary encoders, the maximum possible absolute position (LU) is calculated as follows: Motor encoder with position tracking: EPOS: p29247 * p29244 Motor encoder without position tracking: • For multi-turn encoders: EPOS: p29247 * p29248 * 4096 / p29249 • For single-turn encoders: EPOS: p29247 * p29248 / p29249",
"cls": "Applica- tion/technological function faulty (17)",
"rx": "OFF1 (OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7599",
"cat": "drive",
"type": "fault",
"codes": [
"F7599",
"7599"
],
"title": "엔코더 1: 조정 불가",
"en": "Encoder 1: Adjustment not possible",
"sub": "V90",
"meaning": "엔코더 조정(adjustment)을 수행할 수 없습니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7599",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 321
}
],
"per": {
"v90": {
"t": "Encoder 1: Adjustment not possible",
"pg": 321,
"c": "The maximum encoder value times the factor to convert the absolute position from increments to length units (LU) has exceeded the value range (-2147483648 ... 2147483647) for displaying the posi- tion actual value.",
"r": "If the value for the maximum possible abso- lute position (LU) is greater than 4294967296, then it is not possible to make an adjustment due to an overflow. For rotary encoders, the maximum possible absolute position (LU) is calculated as follows: Motor encoder with position tracking: EPOS: p29247 * p29244 Motor encoder without position tracking: • For multiturn encoders: EPOS: p29247 * p29248 * 4096 / p29249 • For singleturn encoders: EPOS: p29247 * p29248 / p29249",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF1 (NONE, OFF2, OFF3)",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7815",
"cat": "drive",
"type": "fault",
"codes": [
"F7815",
"7815"
],
"title": "파워유닛 교체됨",
"en": "Power unit has been changed",
"sub": "V90",
"meaning": "파워유닛이 교체되어 확인이 필요합니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "NONE",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7815",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 322
}
],
"per": {
"v90": {
"t": "Power unit has been changed",
"pg": 322,
"c": "The code number of the actual power unit does not match the saved number.",
"r": "Connect the original power unit and power up the Control Unit again (POWER ON).",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "NONE",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f7995",
"cat": "drive",
"type": "fault",
"codes": [
"F7995",
"7995"
],
"title": "모터 식별 실패",
"en": "Motor identification failure",
"sub": "V90",
"meaning": "모터 데이터 식별이 실패했습니다.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"react": "OFF2",
"ack": "IMMEDIATELY",
"models": [
"v90"
],
"fam": "drive",
"slug": "f7995",
"src": [
{
"t": "SINAMICS V90 PN Operating Instructions (05/2022, A5E37208830)",
"u": "https://cache.industry.siemens.com/dl/files/936/109810936/att_1104135/v1/V90_PN_1FL6_op_instr_0522_en-US.pdf",
"pg": 322
}
],
"per": {
"v90": {
"t": "Motor identification failure",
"pg": 322,
"c": "For incremental motor, needs pole posi- tion identification when the motor is ser- vo on for the first time. If the motor already in run (i.e. by external force) posi- tion identification may failure.",
"r": "Stop the motor before servo on.",
"cls": "Error in the parameteriza- tion/configuration/commissioni ng procedure (18)",
"rx": "OFF2",
"ack": "IMMEDIATELY",
"d": "v90"
}
},
"kw": []
},
{
"id": "drive-f80",
"cat": "drive",
"type": "fault",
"codes": [
"F80"
],
"title": "V20: 아날로그 입력 신호 소실",
"en": "Signal lost on analog input",
"sub": "V20",
"meaning": "배선과 입력 전압·전류 범위를 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f80",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "Signal lost on analog input",
"pg": 37,
"c": "",
"r": "• Check the wiring. • Check whether the analog inputs exceed voltage and current limits. • Contact service department or change converter.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
},
{
"id": "drive-f85",
"cat": "drive",
"type": "fault",
"codes": [
"F85"
],
"title": "V20: 외부 고장",
"en": "External fault",
"sub": "V20",
"meaning": "P2106과 외부 고장 입력 설정을 확인합니다.",
"cls": "",
"react": "",
"ack": "",
"models": [
"v20"
],
"fam": "v20",
"slug": "f85",
"src": [
{
"t": "SINAMICS V20 Compact Operating Instructions (12/2024, A5E52951737A) — 8.1 Fault list",
"u": "https://cache.industry.siemens.com/dl/files/915/109977915/att_1309695/v1/V20_cmpct_op_instr_1224_en-US.pdf",
"pg": 37
}
],
"per": {
"v20": {
"t": "External fault",
"pg": 37,
"c": "",
"r": "• Check P2106. • Disable control word 2 bit 13 as command source. • Disable terminal input for fault trigger.",
"cls": "",
"rx": "",
"ack": "",
"d": "v20f"
}
},
"kw": []
}
];
})();
