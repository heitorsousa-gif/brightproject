#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "LodoInteractables.generated.h"

class ALodoCharacter;
class UStaticMeshComponent;
class UTextRenderComponent;
class UBoxComponent;

USTRUCT(BlueprintType)
struct FLodoLoot
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	FName Item;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	int32 Qty = 1;
};

/** Base de tudo que o jogador pode usar com E. */
UCLASS(Abstract)
class LODO_API ALodoInteractable : public AActor
{
	GENERATED_BODY()

public:
	ALodoInteractable();

	/** Distância máxima (cm) para aparecer o prompt. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	float Radius = 160.f;

	/** 0 = instantâneo (apertar E). Maior que 0 = segurar E por este tempo. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	float HoldTime = 0.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	bool bEnabled = true;

	virtual FString GetPrompt() const { return TEXT("Usar"); }
	virtual void Interact(ALodoCharacter* By) {}
	FVector GetInteractionPoint() const { return GetActorLocation(); }

protected:
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "LODO")
	TObjectPtr<UStaticMeshComponent> Mesh;
};

/** Item solto no chão ou na mesa. Some ao ser pego. */
UCLASS()
class LODO_API ALodoPickup : public ALodoInteractable
{
	GENERATED_BODY()

public:
	ALodoPickup();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	FName Item = TEXT("pano");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	int32 Qty = 1;

	virtual FString GetPrompt() const override;
	virtual void Interact(ALodoCharacter* By) override;
	virtual void Tick(float DeltaSeconds) override;

private:
	float Time = 0.f;
	FVector BaseScale = FVector::OneVector;
	virtual void BeginPlay() override;
};

/** Caixote, armário, mochila: segurar E para vasculhar. */
UCLASS()
class LODO_API ALodoContainer : public ALodoInteractable
{
	GENERATED_BODY()

public:
	ALodoContainer();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	FString Label = TEXT("caixote");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	TArray<FLodoLoot> Loot;

	virtual FString GetPrompt() const override;
	virtual void Interact(ALodoCharacter* By) override;
};

/** Bilhete, orelhão, placa: abre o texto na tela. */
UCLASS()
class LODO_API ALodoReadable : public ALodoInteractable
{
	GENERATED_BODY()

public:
	ALodoReadable();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	FString Title = TEXT("Bilhete");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO", meta = (MultiLine = true))
	FString Body;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	FString Verb = TEXT("Ler");

	virtual FString GetPrompt() const override { return Verb + TEXT(": ") + Title; }
	virtual void Interact(ALodoCharacter* By) override;
};

/** Marca de giz numa borda: só aqui o salto é permitido. Ligue a outra ponta em Partner. */
UCLASS()
class LODO_API ALodoJumpMarker : public AActor
{
	GENERATED_BODY()

public:
	ALodoJumpMarker();

	UPROPERTY(EditInstanceOnly, BlueprintReadWrite, Category = "LODO")
	TObjectPtr<ALodoJumpMarker> Partner;

	/** Distância (cm) da marca em que o prompt aparece. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO")
	float Radius = 150.f;

protected:
	UPROPERTY(VisibleAnywhere, Category = "LODO")
	TObjectPtr<UTextRenderComponent> Chalk;
};

/** Volume de água da cheia: dentro dele, se for fundo, o personagem nada. */
UCLASS()
class LODO_API ALodoWaterBody : public AActor
{
	GENERATED_BODY()

public:
	ALodoWaterBody();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "LODO")
	TObjectPtr<UBoxComponent> Volume;

	/** Altura da superfície (topo da caixa) em coordenadas do mundo. */
	double GetSurfaceZ() const;
	bool ContainsXY(const FVector& P) const;
};
