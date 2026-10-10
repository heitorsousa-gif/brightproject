#include "LodoHUD.h"

#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "LodoCharacter.h"
#include "LodoInteractables.h"
#include "LodoInventoryComponent.h"

namespace
{
	const FLinearColor Paper(0.92f, 0.89f, 0.82f);
	const FLinearColor Ink(0.08f, 0.07f, 0.06f);
	const FLinearColor Rust(0.78f, 0.36f, 0.12f);
	const FLinearColor Dim(0.65f, 0.65f, 0.62f);
}

void ALodoHUD::DrawPanel(float X, float Y, float W, float H, float Alpha)
{
	DrawRect(FLinearColor(0.02f, 0.025f, 0.02f, Alpha), X, Y, W, H);
}

void ALodoHUD::DrawCenteredText(const FString& Text, float CX, float Y, const FLinearColor& Color, float Scale)
{
	UFont* Font = GEngine->GetMediumFont();
	float TW = 0.f, TH = 0.f;
	GetTextSize(Text, TW, TH, Font, Scale);
	DrawText(Text, Color, CX - TW * 0.5f, Y, Font, Scale);
}

void ALodoHUD::DrawPrompt(const FString& Key, const FString& Label, float CX, float Y, bool bDim)
{
	UFont* Font = GEngine->GetMediumFont();
	const float Scale = 1.15f;
	float KW = 0.f, KH = 0.f, LW = 0.f, LH = 0.f;
	GetTextSize(Key, KW, KH, Font, Scale);
	GetTextSize(Label, LW, LH, Font, Scale);
	const float Pad = 8.f;
	const float Total = KW + Pad * 2.f + 12.f + LW;
	const float X = CX - Total * 0.5f;
	DrawPanel(X - 10.f, Y - 6.f, Total + 20.f, KH + 12.f, 0.55f);
	DrawRect(bDim ? Dim : Paper, X, Y - 2.f, KW + Pad * 2.f, KH + 4.f);
	DrawText(Key, Ink, X + Pad, Y, Font, Scale);
	DrawText(Label, bDim ? Dim : Paper, X + KW + Pad * 2.f + 12.f, Y, Font, Scale);
}

void ALodoHUD::DrawHUD()
{
	Super::DrawHUD();
	ALodoCharacter* C = Cast<ALodoCharacter>(GetOwningPawn());
	if (!C || !Canvas)
	{
		return;
	}
	const float W = Canvas->ClipX;
	const float H = Canvas->ClipY;
	UFont* Font = GEngine->GetMediumFont();
	UFont* Big = GEngine->GetLargeFont();

	// --- leitura de bilhete / orelhão ------------------------------------
	if (ALodoReadable* R = C->GetReading())
	{
		const float PW = FMath::Min(720.f, W - 80.f);
		const float PX = (W - PW) * 0.5f;
		TArray<FString> Lines;
		R->Body.ParseIntoArray(Lines, TEXT("\n"), false);
		const float LineH = 26.f;
		const float PH = 110.f + static_cast<float>(Lines.Num()) * LineH;
		const float PY = (H - PH) * 0.5f;
		DrawRect(Paper, PX, PY, PW, PH);
		DrawText(R->Title, Rust, PX + 32.f, PY + 24.f, Big, 1.f);
		for (int32 i = 0; i < Lines.Num(); ++i)
		{
			DrawText(Lines[i], Ink, PX + 32.f, PY + 72.f + static_cast<float>(i) * LineH, Font, 1.f);
		}
		DrawCenteredText(TEXT("E / Espaço para fechar"), W * 0.5f, PY + PH + 14.f, Paper);
		return;
	}

	// --- mira ------------------------------------------------------------
	if (C->IsAiming())
	{
		DrawRect(Paper, W * 0.5f - 1.f, H * 0.5f - 9.f, 2.f, 6.f);
		DrawRect(Paper, W * 0.5f - 1.f, H * 0.5f + 3.f, 2.f, 6.f);
		DrawRect(Paper, W * 0.5f - 9.f, H * 0.5f - 1.f, 6.f, 2.f);
		DrawRect(Paper, W * 0.5f + 3.f, H * 0.5f - 1.f, 6.f, 2.f);
	}

	// --- prompts de ação --------------------------------------------------
	float Y = H * 0.74f;
	const FLodoContext& Ctx = C->GetContext();
	if (Ctx.Type != ELodoTraversal::None)
	{
		DrawPrompt(TEXT("ESPAÇO"), Ctx.Label, W * 0.5f, Y);
		Y += 44.f;
	}
	else if (!Ctx.Hint.IsEmpty())
	{
		DrawCenteredText(Ctx.Hint, W * 0.5f, Y, Dim);
		Y += 34.f;
	}
	if (ALodoInteractable* F = C->GetFocus())
	{
		const bool bHold = F->HoldTime > 0.f;
		DrawPrompt(bHold ? TEXT("SEGURE E") : TEXT("E"), F->GetPrompt(), W * 0.5f, Y);
		if (bHold && C->GetHoldProgress() > 0.f)
		{
			const float BW = 220.f;
			DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.6f), W * 0.5f - BW * 0.5f, Y + 36.f, BW, 6.f);
			DrawRect(Rust, W * 0.5f - BW * 0.5f, Y + 36.f, BW * C->GetHoldProgress(), 6.f);
		}
	}

	// --- itens recebidos (canto superior direito) -------------------------
	{
		float FY = 28.f;
		for (const FLodoFeedLine& L : C->GetFeed())
		{
			const float A = FMath::Clamp(4.f - L.Age, 0.f, 1.f);
			float TW = 0.f, TH = 0.f;
			GetTextSize(L.Text, TW, TH, Font, 1.1f);
			DrawPanel(W - TW - 48.f, FY - 4.f, TW + 24.f, TH + 8.f, 0.5f * A);
			DrawText(L.Text, FLinearColor(Paper.R, Paper.G, Paper.B, A), W - TW - 36.f, FY, Font, 1.1f);
			FY += TH + 12.f;
		}
	}

	// --- estado (canto inferior direito) --------------------------------
	{
		ULodoInventoryComponent* Inv = C->GetInventory();
		FString State = C->IsSwimming() ? TEXT("NADANDO") : (C->bIsCrouched ? TEXT("AGACHADO") : TEXT(""));
		const FString Ammo = FString::Printf(TEXT(".38  %d"), Inv->Count(TEXT("municao")));
		DrawText(Ammo, Paper, W - 150.f, H - 70.f, Big, 1.f);
		if (!State.IsEmpty())
		{
			DrawText(State, Rust, W - 150.f, H - 104.f, Font, 1.1f);
		}
		if (Inv->IsCrafting())
		{
			const FString Name = ULodoInventoryComponent::ItemName(ULodoInventoryComponent::Recipes()[Inv->GetCraftingIndex()].Result);
			DrawCenteredText(FString::Printf(TEXT("Criando %s"), *Name), W * 0.5f, H - 96.f, Paper);
			DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.6f), W * 0.5f - 120.f, H - 66.f, 240.f, 6.f);
			DrawRect(Rust, W * 0.5f - 120.f, H - 66.f, 240.f * Inv->CraftProgress(), 6.f);
		}
	}

	// --- mochila e criação (Tab) ------------------------------------------
	if (C->IsInventoryOpen())
	{
		ULodoInventoryComponent* Inv = C->GetInventory();
		const float PX = 40.f, PY = 90.f, PW = 420.f;
		const TArray<FLodoRecipe>& Recipes = ULodoInventoryComponent::Recipes();
		const float PH = 120.f + static_cast<float>(Inv->GetAll().Num()) * 26.f + static_cast<float>(Recipes.Num()) * 30.f + 60.f;
		DrawPanel(PX, PY, PW, PH, 0.8f);
		DrawText(TEXT("MOCHILA"), Rust, PX + 20.f, PY + 16.f, Big, 0.9f);
		float LY = PY + 60.f;
		if (Inv->GetAll().Num() == 0)
		{
			DrawText(TEXT("vazia"), Dim, PX + 20.f, LY, Font, 1.f);
			LY += 26.f;
		}
		for (const TPair<FName, int32>& It : Inv->GetAll())
		{
			const FLodoItemDef* Def = ULodoInventoryComponent::Items().Find(It.Key);
			const FString Line = FString::Printf(TEXT("%s   %d/%d"), *ULodoInventoryComponent::ItemName(It.Key), It.Value, Def ? Def->Max : 0);
			DrawText(Line, Paper, PX + 20.f, LY, Font, 1.f);
			LY += 26.f;
		}
		LY += 14.f;
		DrawText(TEXT("CRIAR (tempo real)"), Rust, PX + 20.f, LY, Font, 1.1f);
		LY += 32.f;
		for (int32 i = 0; i < Recipes.Num(); ++i)
		{
			FString Cost;
			for (const TPair<FName, int32>& P : Recipes[i].Cost)
			{
				Cost += FString::Printf(TEXT("%s%d %s"), Cost.IsEmpty() ? TEXT("") : TEXT(" + "), P.Value, *ULodoInventoryComponent::ItemName(P.Key));
			}
			const bool bCan = Inv->CanCraft(i);
			const FString Line = FString::Printf(TEXT("[%d] %s  (%s)"), i + 1, *ULodoInventoryComponent::ItemName(Recipes[i].Result), *Cost);
			DrawText(Line, bCan ? Paper : Dim, PX + 20.f, LY, Font, 1.f);
			LY += 30.f;
		}
	}

	// --- ajuda de controles (H) -----------------------------------------
	if (C->ShowHelp())
	{
		static const TCHAR* Help[] = {
			TEXT("WASD  mover        Shift  correr"),
			TEXT("Mouse  câmera      Botão direito  mirar"),
			TEXT("C  agachar (Ctrl segura)   V  trocar ombro"),
			TEXT("Espaço  ação de travessia (quando aparecer)"),
			TEXT("E  pegar / segurar E  vasculhar"),
			TEXT("Tab  mochila e criação     Backspace  voltar ao início"),
			TEXT("H  esconder esta ajuda"),
		};
		const float HX = 28.f;
		const float HelpH = static_cast<float>(UE_ARRAY_COUNT(Help)) * 22.f;
		float HY = H - 30.f - HelpH;
		DrawPanel(HX - 12.f, HY - 10.f, 470.f, HelpH + 20.f, 0.45f);
		for (const TCHAR* L : Help)
		{
			DrawText(L, Paper, HX, HY, Font, 0.95f);
			HY += 22.f;
		}
	}
}
