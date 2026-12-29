"""Writes PitchBlack.xcodeproj. Run: python3 tools/make-project.py . (from pitch-black-ios)"""
import os,sys
root=sys.argv[1]; ids={}
def i(k): return ids.setdefault(k,'B1%022X'%(len(ids)+1))
T=[('Episode2','PitchBlackEpisode2','com.purplejam.pitchblack.episode2','Pitch Black 2','$(SRCROOT)/games/episode2',''),
   ('AudioPong','PitchBlackAudioPong','com.purplejam.pitchblack.audiopong2','Audio Pong 2','$(SRCROOT)/games/audiopong','INFOPLIST_KEY_NSMicrophoneUsageDescription = "Your friend hears you talk during an online match. Nothing is recorded."; '),
   ('Hush','PitchBlackHush','com.purplejam.pitchblack.hush','Hush','$(SRCROOT)/games/hush',''),
   ('Listener','PitchBlackListener','com.purplejam.pitchblack.listener','The Listener','$(SRCROOT)/games/listener','')]
o=[];a=o.append
a(f"{i('shared')} = {{isa = PBXFileSystemSynchronizedRootGroup; path = Shared; sourceTree = \"<group>\"; }};")
kids=[i('shared')];prods=[];targets=[]
for d,n,b,disp,src,extra in T:
    a(f"{i(d+'grp')} = {{isa = PBXFileSystemSynchronizedRootGroup; path = {d}; sourceTree = \"<group>\"; }};")
    a(f"{i(d+'prod')} = {{isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = {n}.app; sourceTree = BUILT_PRODUCTS_DIR; }};")
    ph=[]
    for p in ('Sources','Frameworks','Resources'):
        a(f"{i(d+p)} = {{isa = PBX{p}BuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; }};"); ph.append(i(d+p))
    a(f"{i(d+'sh')} = {{isa = PBXShellScriptBuildPhase; alwaysOutOfDate = 1; buildActionMask = 2147483647; files = (); inputPaths = (); outputPaths = (); name = \"Copy game\"; runOnlyForDeploymentPostprocessing = 0; shellPath = /bin/sh; shellScript = \"\\\"$SRCROOT/copy-web.sh\\\"\"; }};"); ph.append(i(d+'sh'))
    for c in ('Debug','Release'):
        a(f"{i(d+c)} = {{isa = XCBuildConfiguration; buildSettings = {{ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon; GENERATE_INFOPLIST_FILE = YES; INFOPLIST_FILE = Config/Info.plist; INFOPLIST_KEY_CFBundleDisplayName = \"{disp}\"; {extra}INFOPLIST_KEY_UISupportedInterfaceOrientations = \"UIInterfaceOrientationPortrait UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight\"; PRODUCT_BUNDLE_IDENTIFIER = {b}; PRODUCT_NAME = \"$(TARGET_NAME)\"; WEB_SOURCE = \"{src}\"; }}; name = {c}; }};")
    a(f"{i(d+'cl')} = {{isa = XCConfigurationList; buildConfigurations = ({i(d+'Debug')}, {i(d+'Release')}); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; }};")
    a(f"{i(d)} = {{isa = PBXNativeTarget; buildConfigurationList = {i(d+'cl')}; buildPhases = ({', '.join(ph)}); buildRules = (); dependencies = (); fileSystemSynchronizedGroups = ({i('shared')}, {i(d+'grp')}); name = {n}; productName = {n}; productReference = {i(d+'prod')}; productType = \"com.apple.product-type.application\"; }};")
    kids.append(i(d+'grp')); prods.append(i(d+'prod')); targets.append(i(d))
a(f"{i('products')} = {{isa = PBXGroup; children = ({', '.join(prods)}); name = Products; sourceTree = \"<group>\"; }};")
a(f"{i('main')} = {{isa = PBXGroup; children = ({', '.join(kids+[i('products')])}); sourceTree = \"<group>\"; }};")
base='ALWAYS_SEARCH_USER_PATHS = NO; CLANG_ENABLE_MODULES = YES; ENABLE_USER_SCRIPT_SANDBOXING = NO; IPHONEOS_DEPLOYMENT_TARGET = 18.0; SDKROOT = iphoneos; SWIFT_VERSION = 5.0; TARGETED_DEVICE_FAMILY = "1,2"; CODE_SIGN_STYLE = Automatic; DEVELOPMENT_TEAM = ""; MARKETING_VERSION = 1.0; CURRENT_PROJECT_VERSION = 1; '
a(f"{i('pD')} = {{isa = XCBuildConfiguration; buildSettings = {{{base}SWIFT_OPTIMIZATION_LEVEL = \"-Onone\"; SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG; ONLY_ACTIVE_ARCH = YES; DEBUG_INFORMATION_FORMAT = dwarf; }}; name = Debug; }};")
a(f"{i('pR')} = {{isa = XCBuildConfiguration; buildSettings = {{{base}SWIFT_COMPILATION_MODE = wholemodule; DEBUG_INFORMATION_FORMAT = dwarf; }}; name = Release; }};")
a(f"{i('pcl')} = {{isa = XCConfigurationList; buildConfigurations = ({i('pD')}, {i('pR')}); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; }};")
a(f"{i('proj')} = {{isa = PBXProject; attributes = {{BuildIndependentTargetsInParallel = 1; LastUpgradeCheck = 2610; }}; buildConfigurationList = {i('pcl')}; developmentRegion = en; hasScannedForEncodings = 0; knownRegions = (en, Base); mainGroup = {i('main')}; preferredProjectObjectVersion = 77; productRefGroup = {i('products')}; projectDirPath = \"\"; projectRoot = \"\"; targets = ({', '.join(targets)}); }};")
p=os.path.join(root,'PitchBlack.xcodeproj'); os.makedirs(p,exist_ok=True)
open(p+'/project.pbxproj','w').write('// !$*UTF8*$!\n{ archiveVersion = 1; classes = {}; objectVersion = 77; objects = {\n'+'\n'.join(o)+f"\n}}; rootObject = {i('proj')}; }}\n")
