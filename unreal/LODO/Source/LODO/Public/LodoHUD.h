#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "LodoHUD.generated.h"

/** HUD desenhado direto no Canvas (não depende de assets de UMG). */
UCLASS()
class LODO_API ALodoHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;

private:
	void DrawPrompt(const FString& Key, const FString& Label, float CX, float Y, bool bDim = false);
	void DrawCenteredText(const FString& Text, float CX, float Y, const FLinearColor& Color, float Scale = 1.f);
	void DrawPanel(float X, float Y, float W, float H, float Alpha = 0.72f);
};
