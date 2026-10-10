#include "LodoGameMode.h"

#include "LodoCharacter.h"
#include "LodoHUD.h"

ALodoGameMode::ALodoGameMode()
{
	DefaultPawnClass = ALodoCharacter::StaticClass();
	HUDClass = ALodoHUD::StaticClass();
}
